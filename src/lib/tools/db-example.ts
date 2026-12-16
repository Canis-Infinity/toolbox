export const DB_EXAMPLE = `Table users {
  id integer [pk]
  name varchar(100) [not null]
  email varchar(255) [unique]
}

Table orders {
  id integer [pk]
  user_id integer [not null, ref: > users.id]
  status varchar(30)
  created_at timestamp
}

Table products {
  id integer [pk]
  name varchar(200)
  price decimal(10,2)
}

Table order_items {
  order_id integer [ref: > orders.id]
  product_id integer [ref: > products.id]
  quantity integer [not null]
  indexes {
    (order_id, product_id) [pk]
  }
}`;
