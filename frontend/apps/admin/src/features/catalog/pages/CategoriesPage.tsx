import { useRef, useState } from 'react'
import { formatDateTime, type Category } from '@campus-mall/shared'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@campus-mall/ui/components/alert-dialog'
import { Badge } from '@campus-mall/ui/components/badge'
import { Button } from '@campus-mall/ui/components/button'
import { Skeleton } from '@campus-mall/ui/components/skeleton'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@campus-mall/ui/components/table'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Pencil, Plus, RefreshCw, Tags, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { CategoryFormDialog } from '@/features/catalog/components/CategoryFormDialog'
import {
  invalidateAdminCatalog,
  useAdminCategories,
} from '@/features/catalog/queries'
import { catalogApi } from '@/lib/runtime'

export function CategoriesPage() {
  const queryClient = useQueryClient()
  const categoriesQuery = useAdminCategories()
  const deleteSessionRef = useRef(0)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editing, setEditing] = useState<Category | null>(null)
  const [deleting, setDeleting] = useState<Category | null>(null)

  const deleteMutation = useMutation({
    mutationFn: async ({
      id,
      requestSession,
    }: {
      id: string
      requestSession: number
    }) => {
      await catalogApi.deleteCategory(id)
      return { requestSession }
    },
    onSuccess: ({ requestSession }) => {
      invalidateAdminCatalog(queryClient)
      if (deleteSessionRef.current !== requestSession) {
        return
      }
      toast.success('分类已删除')
      setDeleting(null)
    },
  })

  const categories = categoriesQuery.data ?? []

  const openCreate = () => {
    setEditing(null)
    setDialogOpen(true)
  }

  const openEdit = (category: Category) => {
    setEditing(category)
    setDialogOpen(true)
  }

  return (
    <div className="space-y-4">
      <section className="solid-panel flex flex-wrap items-center justify-between gap-3 rounded-2xl p-4 sm:p-5">
        <div className="flex items-center gap-2.5">
          <span className="flex size-9 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <Tags className="size-4.5" />
          </span>
          <div>
            <h2 className="text-sm font-semibold text-foreground">分类列表</h2>
            <p className="text-xs text-muted-foreground">
              按排序值升序展示，无关联商品的分类可删除
            </p>
          </div>
        </div>

        <Button
          type="button"
          onClick={openCreate}
          className="prism-primary-btn prism-glint h-9.5 rounded-full border-0 px-4 text-sm font-medium"
        >
          <Plus className="size-4" />
          新增分类
        </Button>
      </section>

      <section className="solid-panel overflow-hidden rounded-2xl">
        {categoriesQuery.isLoading ? (
          <div className="space-y-3 p-5">
            {Array.from({ length: 5 }).map((_, index) => (
              <Skeleton key={index} className="h-11 w-full rounded-xl" />
            ))}
          </div>
        ) : categoriesQuery.isError ? (
          <div className="flex flex-col items-center gap-3 py-14 text-sm text-muted-foreground">
            <span>分类加载失败</span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void categoriesQuery.refetch()}
              className="rounded-full"
            >
              <RefreshCw className="size-3.5" />
              重试
            </Button>
          </div>
        ) : categories.length === 0 ? (
          <div className="flex flex-col items-center gap-3 py-14 text-sm text-muted-foreground">
            <span>暂无分类</span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={openCreate}
              className="rounded-full"
            >
              <Plus className="size-3.5" />
              新增第一个分类
            </Button>
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/35 hover:bg-muted/35">
                <TableHead className="pl-5">分类名称</TableHead>
                <TableHead className="w-24">排序值</TableHead>
                <TableHead className="w-24">状态</TableHead>
                <TableHead className="w-44">更新时间</TableHead>
                <TableHead className="w-32 pr-5 text-right">操作</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {categories.map((category) => {
                const active = category.status === 'ACTIVE'
                return (
                  <TableRow key={category.id}>
                    <TableCell className="pl-5 font-medium text-foreground">
                      {category.name}
                    </TableCell>
                    <TableCell className="font-mono-num text-muted-foreground">
                      {category.sort_order}
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant="outline"
                        className={
                          active
                            ? 'rounded-full border-emerald-500/20 bg-status-open-soft text-status-open'
                            : 'rounded-full border-border bg-muted text-muted-foreground'
                        }
                      >
                        {active ? '启用' : '禁用'}
                      </Badge>
                    </TableCell>
                    <TableCell className="font-mono-num text-xs text-muted-foreground">
                      {formatDateTime(category.updated_at)}
                    </TableCell>
                    <TableCell className="pr-5 text-right">
                      <div className="inline-flex items-center gap-1">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          aria-label={`编辑 ${category.name}`}
                          onClick={() => openEdit(category)}
                          className="rounded-lg text-muted-foreground hover:text-foreground"
                        >
                          <Pencil className="size-3.5" />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          aria-label={`删除 ${category.name}`}
                          onClick={() => {
                            deleteSessionRef.current += 1
                            setDeleting(category)
                          }}
                          className="rounded-lg text-muted-foreground hover:text-destructive"
                        >
                          <Trash2 className="size-3.5" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
        )}
      </section>

      <CategoryFormDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        category={editing}
      />

      <AlertDialog
        open={Boolean(deleting)}
        onOpenChange={(open) => {
          if (!open) {
            deleteSessionRef.current += 1
            setDeleting(null)
          }
        }}
      >
        <AlertDialogContent className="glass-panel rounded-3xl">
          <AlertDialogHeader>
            <AlertDialogTitle>确认删除分类？</AlertDialogTitle>
            <AlertDialogDescription>
              将删除分类「{deleting?.name}」。若该分类下仍有关联商品，删除会被拒绝。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="rounded-full">取消</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={deleteMutation.isPending}
              onClick={(event) => {
                event.preventDefault()
                if (deleting) {
                  deleteMutation.mutate({
                    id: deleting.id,
                    requestSession: deleteSessionRef.current,
                  })
                }
              }}
              className="rounded-full"
            >
              确认删除
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
