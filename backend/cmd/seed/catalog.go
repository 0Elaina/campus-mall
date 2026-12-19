package main

import (
	"context"
	"errors"
	"fmt"

	"gorm.io/gorm"

	"github.com/0Elaina/campus-mall/backend/internal/module/catalog"
)

type categorySpec struct {
	Name      string
	SortOrder int
}

type productSpec struct {
	Slug        string
	Category    string
	Name        string
	Description string
	PriceCents  int64
	Stock       int
	Status      catalog.ProductStatus
}

var demoCategories = []categorySpec{
	{Name: "饮品零食", SortOrder: 10},
	{Name: "泡面速食", SortOrder: 20},
	{Name: "乳品烘焙", SortOrder: 30},
	{Name: "生鲜水果", SortOrder: 40},
	{Name: "日用百货", SortOrder: 50},
	{Name: "文具办公", SortOrder: 60},
}

var demoProducts = []productSpec{
	{Slug: "cola-500", Category: "饮品零食", Name: "可口可乐 500ml", Description: "经典冰爽碳酸饮料", PriceCents: 350, Stock: 68, Status: catalog.ProductStatusOnSale},
	{Slug: "green-tea-500", Category: "饮品零食", Name: "无糖绿茶 500ml", Description: "清爽茶饮，熬夜复习常备", PriceCents: 400, Stock: 45, Status: catalog.ProductStatusOnSale},
	{Slug: "mineral-water", Category: "饮品零食", Name: "矿泉水 550ml", Description: "校园日常饮用水", PriceCents: 200, Stock: 120, Status: catalog.ProductStatusOnSale},
	{Slug: "potato-chips", Category: "饮品零食", Name: "原味薯片 70g", Description: "酥脆薄片，宿舍追剧搭档", PriceCents: 650, Stock: 5, Status: catalog.ProductStatusOnSale},
	{Slug: "beef-noodles", Category: "泡面速食", Name: "红烧牛肉面 桶装", Description: "经典浓汤，热水即冲", PriceCents: 550, Stock: 40, Status: catalog.ProductStatusOnSale},
	{Slug: "spicy-noodles", Category: "泡面速食", Name: "藤椒拌面 盒装", Description: "麻香爽口，宵夜首选", PriceCents: 750, Stock: 32, Status: catalog.ProductStatusOnSale},
	{Slug: "self-heat-rice", Category: "泡面速食", Name: "自热腊味煲仔饭", Description: "免插电发热，15 分钟即享", PriceCents: 1800, Stock: 18, Status: catalog.ProductStatusOnSale},
	{Slug: "luncheon-meat", Category: "泡面速食", Name: "香煎午餐肉 198g", Description: "泡面加料好帮手", PriceCents: 1250, Stock: 3, Status: catalog.ProductStatusOnSale},
	{Slug: "fresh-milk", Category: "乳品烘焙", Name: "低温鲜牛奶 450ml", Description: "每日冷链直达", PriceCents: 890, Stock: 22, Status: catalog.ProductStatusOnSale},
	{Slug: "greek-yogurt", Category: "乳品烘焙", Name: "原味酸奶杯 150g", Description: "丝滑醇厚，早餐搭配", PriceCents: 680, Stock: 26, Status: catalog.ProductStatusOnSale},
	{Slug: "toast-bread", Category: "乳品烘焙", Name: "全麦切片吐司 300g", Description: "松软低糖，早八快手", PriceCents: 990, Stock: 15, Status: catalog.ProductStatusOnSale},
	{Slug: "croissant", Category: "乳品烘焙", Name: "黄油可颂 2枚装", Description: "香酥多层烘焙点心", PriceCents: 1100, Stock: 0, Status: catalog.ProductStatusOnSale},
	{Slug: "apple-4", Category: "生鲜水果", Name: "红富士苹果 4枚", Description: "脆甜多汁，当季鲜果", PriceCents: 1580, Stock: 20, Status: catalog.ProductStatusOnSale},
	{Slug: "banana-bunch", Category: "生鲜水果", Name: "进口香蕉 约500g", Description: "软糯香甜，能量补充", PriceCents: 790, Stock: 16, Status: catalog.ProductStatusOnSale},
	{Slug: "blueberry-box", Category: "生鲜水果", Name: "鲜摘蓝莓 125g", Description: "果粉饱满，清洗即食", PriceCents: 1490, Stock: 12, Status: catalog.ProductStatusOnSale},
	{Slug: "watermelon-cut", Category: "生鲜水果", Name: "冰镇切块西瓜盒", Description: "夏季限定演示下架品", PriceCents: 1200, Stock: 0, Status: catalog.ProductStatusOffSale},
	{Slug: "tissue-pack", Category: "日用百货", Name: "柔韧抽纸 3提装", Description: "三层加厚，宿舍囤货", PriceCents: 1590, Stock: 35, Status: catalog.ProductStatusOnSale},
	{Slug: "laundry-pods", Category: "日用百货", Name: "除菌洗衣凝珠 30颗", Description: "一颗洗一桶，清香留衣", PriceCents: 2290, Stock: 24, Status: catalog.ProductStatusOnSale},
	{Slug: "toothbrush-set", Category: "日用百货", Name: "软毛牙刷 2支装", Description: "细密护龈刷毛", PriceCents: 990, Stock: 30, Status: catalog.ProductStatusOnSale},
	{Slug: "wet-wipes", Category: "日用百货", Name: "随身湿巾 10片x5包", Description: "外出上课便携清洁", PriceCents: 850, Stock: 42, Status: catalog.ProductStatusOnSale},
	{Slug: "gel-pen-black", Category: "文具办公", Name: "速干中性笔 0.5mm 3支", Description: "考试刷题顺滑不断墨", PriceCents: 750, Stock: 55, Status: catalog.ProductStatusOnSale},
	{Slug: "notebook-b5", Category: "文具办公", Name: "B5 康奈尔笔记本", Description: "加厚护眼纸，课堂笔记", PriceCents: 1090, Stock: 28, Status: catalog.ProductStatusOnSale},
	{Slug: "sticky-notes", Category: "文具办公", Name: "彩色便利贴 4本装", Description: "书签标注与错题索引", PriceCents: 690, Stock: 40, Status: catalog.ProductStatusOnSale},
	{Slug: "highlighter-set", Category: "文具办公", Name: "柔和荧光笔 5色套装", Description: "暂未开售演示下架品", PriceCents: 1450, Stock: 10, Status: catalog.ProductStatusOffSale},
}

func seedCatalog(ctx context.Context, tx *gorm.DB, coverURLs map[string]string) (map[string]catalog.Product, int, int, error) {
	catIDs := make(map[string]int64, len(demoCategories))
	catCreated := 0
	for _, spec := range demoCategories {
		var c catalog.Category
		err := tx.WithContext(ctx).Where("name = ?", spec.Name).First(&c).Error
		if err == nil {
			catIDs[spec.Name] = c.ID
			continue
		}
		if !errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, 0, 0, fmt.Errorf("查询分类 %s 失败: %w", spec.Name, err)
		}
		c = catalog.Category{
			Name:      spec.Name,
			SortOrder: spec.SortOrder,
			Status:    catalog.CategoryStatusActive,
		}
		if err := tx.WithContext(ctx).Create(&c).Error; err != nil {
			return nil, 0, 0, fmt.Errorf("创建分类 %s 失败: %w", spec.Name, err)
		}
		catIDs[spec.Name] = c.ID
		catCreated++
	}

	products := make(map[string]catalog.Product, len(demoProducts))
	prodCreated := 0
	for _, spec := range demoProducts {
		var p catalog.Product
		err := tx.WithContext(ctx).Where("name = ?", spec.Name).First(&p).Error
		if err == nil {
			products[spec.Slug] = p
			continue
		}
		if !errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, 0, 0, fmt.Errorf("查询商品 %s 失败: %w", spec.Name, err)
		}
		p = catalog.Product{
			CategoryID:  catIDs[spec.Category],
			Name:        spec.Name,
			Description: spec.Description,
			CoverPath:   coverURLs[spec.Slug],
			PriceCents:  spec.PriceCents,
			Stock:       spec.Stock,
			SalesCount:  0,
			Status:      spec.Status,
		}
		if err := tx.WithContext(ctx).Create(&p).Error; err != nil {
			return nil, 0, 0, fmt.Errorf("创建商品 %s 失败: %w", spec.Name, err)
		}
		products[spec.Slug] = p
		prodCreated++
	}
	return products, catCreated, prodCreated, nil
}
