package scheduler

import (
	"context"
	"errors"
	"log/slog"
	"runtime/debug"
	"sync"
	"time"

	"github.com/0Elaina/campus-mall/backend/internal/pkg/strx"
)

// Job 描述一个进程内周期性后台任务。
type Job struct {
	Name     string
	Interval time.Duration
	Run      func(ctx context.Context) error
}

// Runner 管理进程内周期性任务，随全局上下文取消而安全停止。
type Runner struct {
	jobs []Job
	wg   sync.WaitGroup
}

// New 创建任务运行器。
func New() *Runner {
	return &Runner{}
}

// Add 注册一个周期性任务，需在 Start 之前调用。
func (r *Runner) Add(job Job) error {
	if strx.IsBlank(job.Name) {
		return errors.New("定时任务名称不能为空")
	}
	if job.Interval <= 0 {
		return errors.New("定时任务执行间隔必须大于 0")
	}
	if job.Run == nil {
		return errors.New("定时任务执行函数不能为空")
	}
	r.jobs = append(r.jobs, job)
	return nil
}

// Start 启动所有已注册的周期性任务，直到 ctx 被取消。
func (r *Runner) Start(ctx context.Context) {
	for _, job := range r.jobs {
		r.wg.Add(1)
		go r.loop(ctx, job)
	}
}

// Wait 等待所有运行中的后台任务安全退出。
func (r *Runner) Wait() {
	r.wg.Wait()
}

func (r *Runner) loop(ctx context.Context, job Job) {
	defer r.wg.Done()

	ticker := time.NewTicker(job.Interval)
	defer ticker.Stop()

	slog.Info("定时任务已启动", "job", job.Name, "interval", job.Interval.String())
	for {
		select {
		case <-ctx.Done():
			slog.Info("定时任务已停止", "job", job.Name)
			return
		case <-ticker.C:
			r.execute(ctx, job)
		}
	}
}

func (r *Runner) execute(ctx context.Context, job Job) {
	defer func() {
		if rec := recover(); rec != nil {
			slog.ErrorContext(ctx, "定时任务发生异常",
				"job", job.Name,
				"panic", rec,
				"stack", string(debug.Stack()),
			)
		}
	}()

	if err := job.Run(ctx); err != nil && !errors.Is(err, context.Canceled) {
		slog.ErrorContext(ctx, "定时任务执行失败", "job", job.Name, "error", err)
	}
}
