import type { Product } from '@/types/forge'

const assemblyTools = ['Kìm', 'Nhám', 'Bút panel']

export function findAssemblyTool(products: Product[]) {
  for (const category of assemblyTools) {
    const product = products.find(candidate => candidate.category === category)
    if (product) return product
  }
}
