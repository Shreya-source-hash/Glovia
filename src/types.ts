export type Profile = {
  id: string
  full_name: string
  email: string
  role: 'customer' | 'admin'
  created_at: string
}

export type Category = {
  id: string
  name: string
  slug: string
}

export type Product = {
  id: string
  name: string
  description: string
  price: number
  category_id: string | null
  image_path: string | null
  is_available: boolean
  created_at: string
  categories?: { name: string } | null
}

export type ProductDraft = {
  name: string
  description: string
  price: number
  stock_quantity: number
  category_id: string | null
  is_available: boolean
}
