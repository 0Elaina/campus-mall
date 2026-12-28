package config

import (
	"errors"
	"fmt"
	"os"
	"path/filepath"
	"strings"
	"time"

	"github.com/spf13/viper"

	"github.com/0Elaina/campus-mall/backend/internal/pkg/auth"
	"github.com/0Elaina/campus-mall/backend/internal/pkg/filestore"
	"github.com/0Elaina/campus-mall/backend/internal/pkg/logger"
	oauthpkg "github.com/0Elaina/campus-mall/backend/internal/pkg/oauth"
	"github.com/0Elaina/campus-mall/backend/internal/pkg/strx"
)

const (
	DefaultConfigPath = "configs/config.yaml"
	LocalConfigName   = "config.local.yaml"
	EnvPrefix         = "CAMPUS_MALL"
)

// Config 后端全局配置根结构，按基础设施模块分块扩展。
type Config struct {
	Server   ServerConfig     `mapstructure:"server"`
	Database DatabaseConfig   `mapstructure:"database"`
	Auth     auth.TokenConfig `mapstructure:"auth"`
	Seed     SeedConfig       `mapstructure:"seed"`
	Upload   filestore.Config `mapstructure:"upload"`
	Order    OrderConfig      `mapstructure:"order"`
	AI       AIConfig         `mapstructure:"ai"`
	OAuth    oauthpkg.Config  `mapstructure:"oauth"`
	Log      logger.Options   `mapstructure:"log"`
}

// AIConfig OpenAI 兼容流式大模型接入配置（默认关闭，密钥不入库）。
type AIConfig struct {
	Enabled         bool          `mapstructure:"enabled"`
	BaseURL         string        `mapstructure:"base_url"`
	Model           string        `mapstructure:"model"`
	APIKey          string        `mapstructure:"api_key"`
	ReasoningEffort string        `mapstructure:"reasoning_effort"`
	Timeout         time.Duration `mapstructure:"timeout"`
	MaxToolSteps    int           `mapstructure:"max_tool_steps"`
}

// OrderConfig 订单超时关单与自动完成配置。
type OrderConfig struct {
	PayTimeout        time.Duration `mapstructure:"pay_timeout"`
	AutoCompleteAfter time.Duration `mapstructure:"auto_complete_after"`
}

// SeedConfig 初始账号引导配置，仅在数据库尚无对应端账号时幂等创建。
type SeedConfig struct {
	Username string `mapstructure:"username"`
	Password string `mapstructure:"password"`
	Nickname string `mapstructure:"nickname"`
}

// ServerConfig HTTP 服务基础配置。
type ServerConfig struct {
	Addr               string   `mapstructure:"addr"`
	Mode               string   `mapstructure:"mode"`
	CORSAllowedOrigins []string `mapstructure:"cors_allowed_origins"`
}

// DatabaseConfig SQLite 基础配置。
type DatabaseConfig struct {
	Path   string `mapstructure:"path"`
	LogSQL bool   `mapstructure:"log_sql"`
}

// Load 加载配置文件；若同目录存在 config.local.yaml 则自动合并覆盖，并支持 CAMPUS_MALL_* 环境变量覆盖。
func Load(configPath string) (*Config, error) {
	configPath = strx.DefaultIfBlank(configPath, DefaultConfigPath)

	v := viper.New()
	setDefaults(v)

	v.SetConfigFile(configPath)
	if err := v.ReadInConfig(); err != nil {
		return nil, fmt.Errorf("读取配置文件 %q 失败: %w", configPath, err)
	}

	localPath := filepath.Join(filepath.Dir(configPath), LocalConfigName)
	if _, err := os.Stat(localPath); err == nil {
		v.SetConfigFile(localPath)
		if err := v.MergeInConfig(); err != nil {
			return nil, fmt.Errorf("合并本地配置 %q 失败: %w", localPath, err)
		}
	} else if !errors.Is(err, os.ErrNotExist) {
		return nil, fmt.Errorf("检查本地配置 %q 失败: %w", localPath, err)
	}

	v.SetEnvPrefix(EnvPrefix)
	v.SetEnvKeyReplacer(strings.NewReplacer(".", "_"))
	v.AutomaticEnv()

	var cfg Config
	if err := v.Unmarshal(&cfg); err != nil {
		return nil, fmt.Errorf("解析配置失败: %w", err)
	}

	if err := cfg.validate(); err != nil {
		return nil, err
	}

	return &cfg, nil
}

func setDefaults(v *viper.Viper) {
	v.SetDefault("server.addr", ":8080")
	v.SetDefault("server.mode", "debug")
	v.SetDefault("server.cors_allowed_origins", []string{"http://localhost:5173", "http://localhost:5174"})

	v.SetDefault("database.path", "data/campus-mall.db")
	v.SetDefault("database.log_sql", false)

	v.SetDefault("auth.issuer", "campus-mall")
	v.SetDefault("auth.access_ttl", 30*time.Minute)
	v.SetDefault("auth.refresh_ttl", 7*24*time.Hour)

	v.SetDefault("upload.dir", "uploads")
	v.SetDefault("upload.url_prefix", "/uploads")
	v.SetDefault("upload.max_size_mb", int64(10))

	v.SetDefault("order.pay_timeout", 15*time.Minute)
	v.SetDefault("order.auto_complete_after", 24*time.Hour)

	v.SetDefault("ai.enabled", false)
	v.SetDefault("ai.base_url", "https://api.deepseek.com/v1")
	v.SetDefault("ai.model", "deepseek-flash")
	v.SetDefault("ai.api_key", "")
	v.SetDefault("ai.reasoning_effort", "none")
	v.SetDefault("ai.timeout", 30*time.Second)
	v.SetDefault("ai.max_tool_steps", 4)

	v.SetDefault("oauth.web_base_url", oauthpkg.DefaultWebBaseURL)
	v.SetDefault("oauth.callback_base_url", oauthpkg.DefaultCallbackBaseURL)
	v.SetDefault("oauth.state_ttl", oauthpkg.DefaultStateTTL)
	v.SetDefault("oauth.exchange_ttl", oauthpkg.DefaultExchangeTTL)
	v.SetDefault("oauth.github.enabled", false)
	v.SetDefault("oauth.github.client_id", "")
	v.SetDefault("oauth.github.client_secret", "")
	v.SetDefault("oauth.google.enabled", false)
	v.SetDefault("oauth.google.client_id", "")
	v.SetDefault("oauth.google.client_secret", "")

	v.SetDefault("log.level", "info")
	v.SetDefault("log.format", "text")
	v.SetDefault("log.console", true)
	v.SetDefault("log.file_enabled", true)
	v.SetDefault("log.file_path", "logs/app.log")
	v.SetDefault("log.max_size_mb", 5)
	v.SetDefault("log.max_backups", 3)
	v.SetDefault("log.max_age_days", 7)
	v.SetDefault("log.compress", true)
}

func (c *Config) validate() error {
	if strx.IsBlank(c.Server.Addr) {
		return errors.New("server.addr 不能为空")
	}
	if strx.IsBlank(c.Database.Path) {
		return errors.New("database.path 不能为空")
	}
	if strx.IsBlank(c.Auth.Secret) || len(c.Auth.Secret) < auth.MinSecretLen {
		return fmt.Errorf("auth.secret 长度不能少于 %d 字节(请在 configs/%s 或环境变量 %s_AUTH_SECRET 中配置)", auth.MinSecretLen, LocalConfigName, EnvPrefix)
	}
	if c.Auth.AccessTTL <= 0 || c.Auth.RefreshTTL <= 0 {
		return errors.New("auth.access_ttl 和 auth.refresh_ttl 必须大于 0")
	}
	if strx.IsBlank(c.Upload.Dir) || strx.IsBlank(c.Upload.URLPrefix) {
		return errors.New("upload.dir 和 upload.url_prefix 不能为空")
	}
	if c.Upload.MaxSizeMB <= 0 {
		return errors.New("upload.max_size_mb 必须大于 0")
	}
	if c.Order.PayTimeout <= 0 || c.Order.AutoCompleteAfter <= 0 {
		return errors.New("order.pay_timeout 和 order.auto_complete_after 必须大于 0")
	}
	if strx.HasText(c.Seed.Username) != strx.HasText(c.Seed.Password) {
		return errors.New("seed.username 和 seed.password 必须同时配置或同时留空")
	}
	if c.AI.Enabled {
		if strx.IsBlank(c.AI.BaseURL) || strx.IsBlank(c.AI.Model) {
			return errors.New("ai.enabled 为 true 时 ai.base_url 和 ai.model 不能为空")
		}
		if strx.IsBlank(c.AI.APIKey) {
			return fmt.Errorf("ai.enabled 为 true 时必须提供 ai.api_key(请在 configs/%s 或环境变量 %s_AI_API_KEY 中配置)", LocalConfigName, EnvPrefix)
		}
		if c.AI.Timeout <= 0 {
			return errors.New("ai.timeout 必须大于 0")
		}
		if c.AI.MaxToolSteps < 1 || c.AI.MaxToolSteps > 10 {
			return errors.New("ai.max_tool_steps 必须在 1 到 10 之间")
		}
	}
	if err := c.OAuth.Validate(); err != nil {
		return err
	}
	return nil
}
