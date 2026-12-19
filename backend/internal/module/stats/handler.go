package stats

import (
	"github.com/gin-gonic/gin"

	"github.com/0Elaina/campus-mall/backend/internal/pkg/apiresponse"
)

// Handler 处理 B 端经营概览、趋势与热销排行查询请求。
type Handler struct {
	svc *Service
}

func NewHandler(svc *Service) *Handler {
	return &Handler{svc: svc}
}

// Overview 查询 B 端经营概览指标
// @Summary 查询经营概览
// @Tags Stats
// @Security BearerAuth
// @Param low_stock_threshold query int false "低库存预警阈值(>=0, 默认 10)"
// @Success 200 {object} apiresponse.ApiResponse{data=OverviewVO}
// @Router /admin/stats/overview [get]
func (h *Handler) Overview(c *gin.Context) {
	var query OverviewQuery
	if err := apiresponse.BindQuery(c, &query); err != nil {
		apiresponse.Error(c, err)
		return
	}

	vo, err := h.svc.Overview(c.Request.Context(), query.LowStockThreshold)
	if err != nil {
		apiresponse.Error(c, err)
		return
	}

	apiresponse.Success(c, vo)
}

// Trends 查询近 N 天经营趋势（UTC+8）
// @Summary 查询经营趋势
// @Tags Stats
// @Security BearerAuth
// @Param days query int false "统计天数(7/14/30, 默认 7)"
// @Success 200 {object} apiresponse.ApiResponse{data=TrendsVO}
// @Router /admin/stats/trends [get]
func (h *Handler) Trends(c *gin.Context) {
	var query TrendsQuery
	if err := apiresponse.BindQuery(c, &query); err != nil {
		apiresponse.Error(c, err)
		return
	}

	vo, err := h.svc.Trends(c.Request.Context(), query.Days)
	if err != nil {
		apiresponse.Error(c, err)
		return
	}

	apiresponse.Success(c, vo)
}

// TopProducts 查询热销商品排行
// @Summary 查询热销商品排行
// @Tags Stats
// @Security BearerAuth
// @Param range query string false "统计范围(all/7d/14d/30d, 默认 all)"
// @Param limit query int false "返回条数(1~50, 默认 10)"
// @Success 200 {object} apiresponse.ApiResponse{data=TopProductsVO}
// @Router /admin/stats/top-products [get]
func (h *Handler) TopProducts(c *gin.Context) {
	var query TopProductsQuery
	if err := apiresponse.BindQuery(c, &query); err != nil {
		apiresponse.Error(c, err)
		return
	}

	vo, err := h.svc.TopProducts(c.Request.Context(), query.Range, query.Limit)
	if err != nil {
		apiresponse.Error(c, err)
		return
	}

	apiresponse.Success(c, vo)
}
