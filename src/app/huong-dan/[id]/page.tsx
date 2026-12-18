import { ArticlePage } from '@/features/articles'
export default async function GuideDetail({ params }: { params: Promise<{ id: string }> }) { return <ArticlePage type="guide" id={(await params).id} /> }
