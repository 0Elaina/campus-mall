package main

import (
	"fmt"
	"image"
	"image/color"
	"image/png"
	"math"
	"os"
	"path"
	"path/filepath"
	"strings"

	"github.com/0Elaina/campus-mall/backend/internal/pkg/filestore"
)

const (
	seedCoverSize   = 400
	seedCoverSubdir = "products/seed"
)

type palette struct {
	start color.RGBA
	end   color.RGBA
	badge color.RGBA
}

var categoryPalettes = map[string]palette{
	"饮品零食": {
		start: color.RGBA{R: 255, G: 214, B: 170, A: 255},
		end:   color.RGBA{R: 255, G: 146, B: 102, A: 255},
		badge: color.RGBA{R: 255, G: 248, B: 240, A: 220},
	},
	"泡面速食": {
		start: color.RGBA{R: 255, G: 230, B: 158, A: 255},
		end:   color.RGBA{R: 242, G: 166, B: 73, A: 255},
		badge: color.RGBA{R: 255, G: 250, B: 235, A: 220},
	},
	"乳品烘焙": {
		start: color.RGBA{R: 210, G: 235, B: 255, A: 255},
		end:   color.RGBA{R: 132, G: 186, B: 242, A: 255},
		badge: color.RGBA{R: 242, G: 249, B: 255, A: 220},
	},
	"生鲜水果": {
		start: color.RGBA{R: 198, G: 240, B: 204, A: 255},
		end:   color.RGBA{R: 98, G: 190, B: 124, A: 255},
		badge: color.RGBA{R: 240, G: 252, B: 242, A: 220},
	},
	"日用百货": {
		start: color.RGBA{R: 212, G: 218, B: 255, A: 255},
		end:   color.RGBA{R: 136, G: 148, B: 228, A: 255},
		badge: color.RGBA{R: 244, G: 246, B: 255, A: 220},
	},
	"文具办公": {
		start: color.RGBA{R: 236, G: 210, B: 245, A: 255},
		end:   color.RGBA{R: 178, G: 130, B: 210, A: 255},
		badge: color.RGBA{R: 250, G: 242, B: 252, A: 220},
	},
}

func ensureSeedCovers(cfg filestore.Config, specs []productSpec, overwrite bool) (map[string]string, int, error) {
	dir := filepath.Join(cfg.Dir, filepath.FromSlash(seedCoverSubdir))
	if err := os.MkdirAll(dir, 0o755); err != nil {
		return nil, 0, fmt.Errorf("创建演示封面目录失败: %w", err)
	}

	prefix := "/" + strings.Trim(cfg.URLPrefix, "/")
	urls := make(map[string]string, len(specs))
	created := 0

	for i, sp := range specs {
		filename := sp.Slug + ".png"
		fullPath := filepath.Join(dir, filename)
		urls[sp.Slug] = path.Join(prefix, seedCoverSubdir, filename)

		if !overwrite {
			if _, err := os.Stat(fullPath); err == nil {
				continue
			}
		}

		p := categoryPalettes[sp.Category]
		if err := writeCoverPNG(fullPath, p, i); err != nil {
			return nil, 0, fmt.Errorf("写入封面 %s 失败: %w", filename, err)
		}
		created++
	}
	return urls, created, nil
}

func writeCoverPNG(fullPath string, p palette, seedIdx int) error {
	img := image.NewRGBA(image.Rect(0, 0, seedCoverSize, seedCoverSize))
	cx := float64(seedCoverSize) * (0.46 + float64(seedIdx%3)*0.04)
	cy := float64(seedCoverSize) * (0.46 + float64((seedIdx/3)%2)*0.05)
	outerR := 112.0
	innerR := 66.0

	for y := 0; y < seedCoverSize; y++ {
		for x := 0; x < seedCoverSize; x++ {
			t := float64(x+y) / float64(2*(seedCoverSize-1))
			c := blend(p.start, p.end, t)

			dx := float64(x) - cx
			dy := float64(y) - cy
			dist := math.Hypot(dx, dy)
			if dist <= outerR && dist >= innerR {
				c = blend(c, p.badge, 0.42)
			} else if dist < innerR-14 {
				c = blend(c, p.badge, 0.78)
			}
			img.SetRGBA(x, y, c)
		}
	}

	f, err := os.Create(fullPath)
	if err != nil {
		return err
	}
	defer f.Close()
	return png.Encode(f, img)
}

func blend(a, b color.RGBA, t float64) color.RGBA {
	if t < 0 {
		t = 0
	}
	if t > 1 {
		t = 1
	}
	return color.RGBA{
		R: uint8(float64(a.R)*(1-t) + float64(b.R)*t),
		G: uint8(float64(a.G)*(1-t) + float64(b.G)*t),
		B: uint8(float64(a.B)*(1-t) + float64(b.B)*t),
		A: 255,
	}
}
