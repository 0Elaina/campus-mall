package filestore

import (
	"bytes"
	"errors"
	"fmt"
	"io"
	"mime/multipart"
	"os"
	"path"
	"path/filepath"
	"strings"

	"github.com/gabriel-vasile/mimetype"
	"github.com/google/uuid"

	"github.com/0Elaina/campus-mall/backend/internal/pkg/apicode"
	"github.com/0Elaina/campus-mall/backend/internal/pkg/bizerr"
	"github.com/0Elaina/campus-mall/backend/internal/pkg/strx"
	"github.com/0Elaina/campus-mall/backend/internal/pkg/timex"
)

const (
	defaultDir       = "uploads"
	defaultURLPrefix = "/uploads"
	defaultMaxSizeMB = 10
	bytesPerMB       = 1 << 20
	maxCategoryLen   = 32
)

// Config 定义本地文件存储目录、访问前缀与默认单文件上限。
type Config struct {
	Dir       string `mapstructure:"dir"`
	URLPrefix string `mapstructure:"url_prefix"`
	MaxSizeMB int64  `mapstructure:"max_size_mb"`
}

// Rule 定义单次上传校验规则，便于按业务扩展图片、PDF、文档、音频等任意格式。
type Rule struct {
	MaxSize      int64             // 单文件最大字节数；<= 0 时使用 Store 默认上限
	AllowedTypes map[string]string // 允许的真实 MIME -> 安全扩展名（空串时采用探测扩展名）
}

// SavedFile 描述落盘成功后的文件元信息。
type SavedFile struct {
	URL         string
	ContentType string
	Size        int64
}

// ImageRule 返回常用图片类型的默认校验规则；maxSize <= 0 时沿用 Store 默认大小上限。
func ImageRule(maxSize int64) Rule {
	return Rule{
		MaxSize: maxSize,
		AllowedTypes: map[string]string{
			"image/jpeg": ".jpg",
			"image/png":  ".png",
			"image/webp": ".webp",
			"image/gif":  ".gif",
		},
	}
}

// LocalStore 提供轻量级本地磁盘文件保存与安全删除能力。
type LocalStore struct {
	absDir         string
	urlPrefix      string
	defaultMaxSize int64
}

// NewLocalStore 初始化本地文件存储并确保存储根目录存在。
func NewLocalStore(cfg Config) (*LocalStore, error) {
	dir := strx.DefaultIfBlank(cfg.Dir, defaultDir)
	absDir, err := filepath.Abs(dir)
	if err != nil {
		return nil, fmt.Errorf("解析上传目录失败: %w", err)
	}
	if err := os.MkdirAll(absDir, 0o755); err != nil {
		return nil, fmt.Errorf("创建上传目录失败: %w", err)
	}

	prefix := normalizeURLPrefix(cfg.URLPrefix)
	maxSizeMB := cfg.MaxSizeMB
	if maxSizeMB <= 0 {
		maxSizeMB = defaultMaxSizeMB
	}

	return &LocalStore{
		absDir:         absDir,
		urlPrefix:      prefix,
		defaultMaxSize: maxSizeMB * bytesPerMB,
	}, nil
}

// Dir 返回本地存储根目录绝对路径，供 Gin 静态路由挂载。
func (s *LocalStore) Dir() string {
	return s.absDir
}

// URLPrefix 返回静态访问路径前缀（例如 /uploads）。
func (s *LocalStore) URLPrefix() string {
	return s.urlPrefix
}

// MaxSize 返回默认单文件最大字节上限。
func (s *LocalStore) MaxSize() int64 {
	return s.defaultMaxSize
}

// Save 校验文件大小与魔数真实 MIME 后，按 <category>/<YYYY>/<MM>/<uuidv7>.<ext> 落盘并返回相对访问路径。
func (s *LocalStore) Save(category string, fh *multipart.FileHeader, rule Rule) (*SavedFile, error) {
	if !isSafeCategory(category) {
		return nil, fmt.Errorf("非法的上传分类目录: %q", category)
	}
	if len(rule.AllowedTypes) == 0 {
		return nil, errors.New("上传规则允许的文件类型不能为空")
	}
	if fh == nil || fh.Size <= 0 {
		return nil, bizerr.NewWithMessage(apicode.BAD_REQUEST, "上传文件不能为空")
	}

	maxSize := rule.MaxSize
	if maxSize <= 0 {
		maxSize = s.defaultMaxSize
	}
	if fh.Size > maxSize {
		return nil, bizerr.NewWithMessage(apicode.BAD_REQUEST, "文件大小超出限制")
	}

	src, err := fh.Open()
	if err != nil {
		return nil, fmt.Errorf("打开上传文件失败: %w", err)
	}
	defer src.Close()

	var headerBuf bytes.Buffer
	mtype, err := mimetype.DetectReader(io.TeeReader(src, &headerBuf))
	if err != nil {
		return nil, fmt.Errorf("识别文件类型失败: %w", err)
	}

	mimeType, _, _ := strings.Cut(mtype.String(), ";")
	mimeType = strings.ToLower(strings.TrimSpace(mimeType))

	ext, allowed := rule.AllowedTypes[mimeType]
	if !allowed {
		return nil, bizerr.NewWithMessage(apicode.BAD_REQUEST, "不支持的文件格式")
	}
	if ext == "" {
		ext = mtype.Extension()
	}

	id, err := uuid.NewV7()
	if err != nil {
		return nil, fmt.Errorf("生成文件标识失败: %w", err)
	}

	now := timex.NowUTC()
	year := now.Format("2006")
	month := now.Format("01")
	filename := id.String() + ext

	targetDir := filepath.Join(s.absDir, category, year, month)
	if err := os.MkdirAll(targetDir, 0o755); err != nil {
		return nil, fmt.Errorf("创建目标上传目录失败: %w", err)
	}

	targetPath := filepath.Join(targetDir, filename)
	dst, err := os.Create(targetPath)
	if err != nil {
		return nil, fmt.Errorf("创建目标文件失败: %w", err)
	}

	written, copyErr := io.Copy(dst, io.LimitReader(io.MultiReader(&headerBuf, src), maxSize+1))
	closeErr := dst.Close()

	if copyErr != nil || closeErr != nil {
		_ = os.Remove(targetPath)
		if copyErr != nil {
			return nil, fmt.Errorf("写入上传文件失败: %w", copyErr)
		}
		return nil, fmt.Errorf("关闭上传文件失败: %w", closeErr)
	}
	if written == 0 {
		_ = os.Remove(targetPath)
		return nil, bizerr.NewWithMessage(apicode.BAD_REQUEST, "上传文件不能为空")
	}
	if written > maxSize {
		_ = os.Remove(targetPath)
		return nil, bizerr.NewWithMessage(apicode.BAD_REQUEST, "文件大小超出限制")
	}

	return &SavedFile{
		URL:         path.Join(s.urlPrefix, category, year, month, filename),
		ContentType: mimeType,
		Size:        written,
	}, nil
}

// Delete 根据相对访问路径安全删除本地文件；目标不存在时视为成功。
func (s *LocalStore) Delete(relativeURL string) error {
	prefixWithSlash := s.urlPrefix + "/"
	if !strings.HasPrefix(relativeURL, prefixWithSlash) {
		return fmt.Errorf("非法的上传文件路径: %q", relativeURL)
	}

	rel := strings.TrimPrefix(relativeURL, prefixWithSlash)
	cleanRel := filepath.Clean(filepath.FromSlash(rel))
	if filepath.IsAbs(cleanRel) || cleanRel == "." || strings.HasPrefix(cleanRel, "..") {
		return fmt.Errorf("不安全的上传文件路径: %q", relativeURL)
	}

	targetPath := filepath.Join(s.absDir, cleanRel)
	checkRel, err := filepath.Rel(s.absDir, targetPath)
	if err != nil || checkRel == "." || strings.HasPrefix(checkRel, "..") {
		return fmt.Errorf("文件路径越界: %q", relativeURL)
	}

	if err := os.Remove(targetPath); err != nil && !errors.Is(err, os.ErrNotExist) {
		return fmt.Errorf("删除上传文件失败: %w", err)
	}
	return nil
}

func normalizeURLPrefix(raw string) string {
	p := strx.DefaultIfBlank(raw, defaultURLPrefix)
	if !strings.HasPrefix(p, "/") {
		p = "/" + p
	}
	p = strings.TrimRight(p, "/")
	if p == "" {
		return defaultURLPrefix
	}
	return p
}

func isSafeCategory(s string) bool {
	if len(s) == 0 || len(s) > maxCategoryLen {
		return false
	}
	for i := 0; i < len(s); i++ {
		c := s[i]
		isLower := c >= 'a' && c <= 'z'
		isDigit := c >= '0' && c <= '9'
		if i == 0 && !isLower && !isDigit {
			return false
		}
		if !isLower && !isDigit && c != '-' && c != '_' {
			return false
		}
	}
	return true
}
