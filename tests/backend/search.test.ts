import { describe, expect, it } from 'vitest'
import { matchesProduct } from '../../src/lib/search'

const product = {
  name: 'Gundam Đỏ RX-78', sku: 'GF-BD-004', grade: 'HG',
  category: 'Phụ kiện', series: 'Universal Century', brand: 'Bandai',
}

describe('Tìm kiếm danh mục', () => {
  it('matches without accents across catalog fields', () => {
    expect(matchesProduct(product, 'do phu kien HG')).toBe(true)
    expect(matchesProduct(product, 'gf-bd-004')).toBe(true)
  })

  it('allows one edit in longer words while retaining short grades', () => {
    expect(matchesProduct(product, 'gudnam century')).toBe(true)
    expect(matchesProduct(product, 'MG gundam')).toBe(false)
  })
})
