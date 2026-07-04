export async function clearCartItems(userId: number): Promise<void> {
  const url = `${process.env.VITE_SUPABASE_URL}/rest/v1/cart_items?user_id=eq.${userId}`
  await fetch(url, {
    method: 'DELETE',
    headers: {
      apikey: process.env.VITE_SUPABASE_ANON_KEY as string,
      Authorization: `Bearer ${process.env.SUPABASE_SERVICE_ROLE_KEY}`,
    },
  })
}

export async function seedCartItem(userId: number, productId: string, quantity: number): Promise<void> {
  const url = `${process.env.VITE_SUPABASE_URL}/rest/v1/cart_items`
  await fetch(url, {
    method: 'POST',
    headers: {
      apikey: process.env.VITE_SUPABASE_ANON_KEY as string,
      Authorization: `Bearer ${process.env.SUPABASE_SERVICE_ROLE_KEY}`,
      'Content-Type': 'application/json',
      Prefer: 'resolution=merge-duplicates',
    },
    body: JSON.stringify({ user_id: userId, product_id: productId, quantity }),
  })
}

export async function getCartItemQuantity(userId: number, productId: string): Promise<number | null> {
  const url = `${process.env.VITE_SUPABASE_URL}/rest/v1/cart_items?user_id=eq.${userId}&product_id=eq.${productId}&select=quantity`
  const response = await fetch(url, {
    headers: {
      apikey: process.env.VITE_SUPABASE_ANON_KEY as string,
      Authorization: `Bearer ${process.env.SUPABASE_SERVICE_ROLE_KEY}`,
    },
  })
  const rows = (await response.json()) as Array<{ quantity: number }>
  return rows[0]?.quantity ?? null
}

export async function getOrderCount(userId: number): Promise<number> {
  const url = `${process.env.VITE_SUPABASE_URL}/rest/v1/orders?user_id=eq.${userId}&select=id`
  const response = await fetch(url, {
    headers: {
      apikey: process.env.VITE_SUPABASE_ANON_KEY as string,
      Authorization: `Bearer ${process.env.SUPABASE_SERVICE_ROLE_KEY}`,
      Prefer: 'count=exact',
    },
  })
  const rows = (await response.json()) as unknown[]
  return rows.length
}

export async function updateProductPrice(productId: string, price: number): Promise<void> {
  const url = `${process.env.VITE_SUPABASE_URL}/rest/v1/products?id=eq.${productId}`
  await fetch(url, {
    method: 'PATCH',
    headers: {
      apikey: process.env.VITE_SUPABASE_ANON_KEY as string,
      Authorization: `Bearer ${process.env.SUPABASE_SERVICE_ROLE_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ price }),
  })
}

export async function getOrderItemUnitPrice(
  orderId: number,
  productId: string
): Promise<number | null> {
  const url = `${process.env.VITE_SUPABASE_URL}/rest/v1/order_items?order_id=eq.${orderId}&product_id=eq.${productId}&select=unit_price`
  const response = await fetch(url, {
    headers: {
      apikey: process.env.VITE_SUPABASE_ANON_KEY as string,
      Authorization: `Bearer ${process.env.SUPABASE_SERVICE_ROLE_KEY}`,
    },
  })
  const rows = (await response.json()) as Array<{ unit_price: number }>
  return rows[0]?.unit_price ?? null
}

export async function clearOrders(userId: number): Promise<void> {
  const url = `${process.env.VITE_SUPABASE_URL}/rest/v1/orders?user_id=eq.${userId}`
  await fetch(url, {
    method: 'DELETE',
    headers: {
      apikey: process.env.VITE_SUPABASE_ANON_KEY as string,
      Authorization: `Bearer ${process.env.SUPABASE_SERVICE_ROLE_KEY}`,
    },
  })
}

export async function seedOrder(
  userId: number,
  totalAmount: number,
  createdAt?: string
): Promise<number> {
  const url = `${process.env.VITE_SUPABASE_URL}/rest/v1/orders`
  const response = await fetch(url, {
    method: 'POST',
    headers: {
      apikey: process.env.VITE_SUPABASE_ANON_KEY as string,
      Authorization: `Bearer ${process.env.SUPABASE_SERVICE_ROLE_KEY}`,
      'Content-Type': 'application/json',
      Prefer: 'return=representation',
    },
    body: JSON.stringify({
      user_id: userId,
      total_amount: totalAmount,
      status: 'completed',
      ...(createdAt ? { created_at: createdAt } : {}),
    }),
  })
  const rows = (await response.json()) as Array<{ id: number }>
  return rows[0].id
}

export async function seedOrderItem(
  orderId: number,
  productId: string,
  productName: string,
  unitPrice: number,
  quantity: number
): Promise<void> {
  const url = `${process.env.VITE_SUPABASE_URL}/rest/v1/order_items`
  await fetch(url, {
    method: 'POST',
    headers: {
      apikey: process.env.VITE_SUPABASE_ANON_KEY as string,
      Authorization: `Bearer ${process.env.SUPABASE_SERVICE_ROLE_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      order_id: orderId,
      product_id: productId,
      product_name: productName,
      unit_price: unitPrice,
      quantity,
    }),
  })
}
