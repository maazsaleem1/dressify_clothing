# Website Orders + Reviews → Retail Admin Panel

Yeh guide **Dressify inventory-dashboard** se nikaali gayi hai. Copy karke apne **MongoDB retail admin** mein Orders + Reviews integrate karo.  
Is Firebase shop panel se online Orders / Reviews / Homepage Slider **hata diye gaye** — ab woh kaam naye admin mein hona chahiye.

Related: `CLOUDINARY_PRODUCT_IMAGES_README.md` (product images).

---

## Big picture

```
[Website checkout / review form]
        ↓
[Create Order / Review in DB]   ← status: Pending / pending
        ↓
[Retail Admin: list + filter]
        ↓
[Admin confirms / updates]
        ↓
[Website shows updated status / approved reviews only]
```

**Is project mein (pehli integration):** website Firestore `orders` / `reviews` collections likhti thi; yeh admin unhe read/update karta tha.

**Aapka naya setup:** website + retail admin → **MongoDB** (same DB / same API). Pattern same hai — sirf Firebase ki jagah Mongo + REST.

---

# PART A — ORDERS

## 1) Status flow (confirm from admin)

```
Pending → Accepted → Shipped → Delivered
              ↘ Cancelled (kabhi bhi)
```

| Status | Meaning | Admin action |
|--------|---------|--------------|
| `Pending` | Website se naya order | List pe dikhao; **Accept** |
| `Accepted` | Confirm / process | Stock cut (agar shared inventory); **Ship** |
| `Shipped` | Dispatch | Optional tracking #; **Deliver** |
| `Delivered` | Complete | Revenue / “sold” count |
| `Cancelled` | Cancel | Restock rules apne hisaab se |

Is codebase mein **Accept** pe stock reduce hota tha (Firestore transaction + `inventoryId` + size qty). Mongo retail admin mein:

- Agar stock **usi** inventory se share hai → Accept pe stock decrement API  
- Agar website alag stock → sirf status update  

## 2) Order document shape (website → DB)

Website checkout ke baad create:

```json
{
  "orderNumber": "ORD-1710000000000",
  "orderDate": "2026-03-02T12:00:00.000Z",
  "status": "Pending",
  "customer": {
    "name": "Ali Khan",
    "email": "ali@email.com",
    "phone": "03xx..."
  },
  "shippingAddress": "House…, City",
  "paymentMethod": "COD",
  "paymentStatus": "Unpaid",
  "items": [
    {
      "productId": "mongoProductId",
      "inventoryId": "optional-same-as-productId",
      "productName": "Winter Hoodie",
      "sku": "WH-001",
      "size": "L",
      "quantity": 2,
      "unitPrice": 4500
    }
  ],
  "subtotal": 9000,
  "shipping": 249,
  "tax": 0,
  "totalAmount": 9249,
  "trackingNumber": null,
  "createdAt": "...",
  "updatedAt": "..."
}
```

Notes from this project:

- `orderNumber` = `ORD-${Date.now()}` (ya sequential)  
- Default status = **`Pending`**  
- Shipping field: `shipping` (preferred) ya legacy `shippingCost`; default shipping used in email UI was **Rs. 249**  
- Items need `productName`, `size`, `quantity`, `unitPrice`; stock cut ke liye `inventoryId` / `productId`

### Mongoose sketch

```js
const orderItemSchema = new mongoose.Schema({
  productId: { type: mongoose.Schema.Types.ObjectId, ref: 'Product' },
  productName: String,
  sku: String,
  size: String,
  quantity: Number,
  unitPrice: Number,
}, { _id: false });

const orderSchema = new mongoose.Schema({
  orderNumber: { type: String, unique: true, required: true },
  orderDate: { type: Date, default: Date.now },
  status: {
    type: String,
    enum: ['Pending', 'Accepted', 'Shipped', 'Delivered', 'Cancelled'],
    default: 'Pending',
  },
  customer: {
    name: String,
    email: String,
    phone: String,
  },
  shippingAddress: String,
  paymentMethod: String,
  paymentStatus: { type: String, default: 'Unpaid' },
  items: [orderItemSchema],
  subtotal: Number,
  shipping: Number,
  tax: { type: Number, default: 0 },
  totalAmount: Number,
  trackingNumber: String,
}, { timestamps: true });
```

## 3) Website API (create)

`POST /api/orders`

```js
// body from checkout
{
  customer: { name, email, phone },
  shippingAddress,
  paymentMethod,
  items: [{ productId, productName, size, quantity, unitPrice }],
  subtotal, shipping, tax, totalAmount
}
// server sets: orderNumber, status: 'Pending', orderDate
```

## 4) Admin APIs

| Method | Endpoint | Purpose |
|--------|----------|---------|
| `GET` | `/api/orders?status=Pending` | List (filter optional) |
| `GET` | `/api/orders/:id` | Details |
| `PATCH` | `/api/orders/:id/status` | `{ "status": "Accepted" }` |
| `PATCH` | `/api/orders/:id` | Optional notes / tracking |
| `POST` | `/api/orders/:id/send-email` | Optional confirmation email |

### Status update rules (mirror of this admin)

```js
const valid = ['Pending', 'Accepted', 'Shipped', 'Delivered', 'Cancelled'];

// Recommended next step UI:
const next = {
  Pending: 'Accepted',
  Accepted: 'Shipped',
  Shipped: 'Delivered',
  Delivered: null,
  Cancelled: null,
};

// On Pending → Accepted:
// 1) For each item, check stock for size
// 2) Decrement stock
// 3) Set status Accepted

// On → Shipped:
// optional: trackingNumber = `TRACK-${Date.now()}`
```

## 5) Admin UI checklist (Orders page)

Is panel mein yeh tha — same banao:

- [ ] Header: “Order Management — website orders”  
- [ ] Search: order #, name, email, phone  
- [ ] Filter: All / Pending / Accepted / Shipped / Delivered / Cancelled  
- [ ] Table: Order #, Customer, Date, Total, Status, Actions  
- [ ] View details modal: customer, address, items, totals, status stepper  
- [ ] Button: **Update to {nextStatus}** (confirm dialog pehle)  
- [ ] Optional: Cancel  
- [ ] Optional: **Send confirmation email** (EmailJS / Resend / Nodemailer)

### Confirm dialog (important)

Status change se pehle custom confirm:

> “Update order status to Accepted?”

Phir API call + list refresh.

## 6) Checkout / order confirmation email (customer email)

Jab user website checkout pe apni info (name, **email**, phone, address) dalta hai aur order place hota hai, **usi email** pe order confirmation jaani chahiye.

### Kab bhejo

| Trigger | Kab |
|---------|-----|
| **Checkout success (recommended)** | Website `POST /orders` ke turant baad — customer ko “order received” |
| **Admin resend** | Orders page → “Send confirmation email” |
| **Optional status updates** | Accepted / Shipped / Delivered pe alag email (same template, naya `status_message`) |

**Required:** `customer.email` empty ho to email mat bhejo — error: `Customer email is required`.

### Flow

```
Checkout form: name + email + phone + address + items
        ↓
Save Order (Pending) in MongoDB
        ↓
Build email template params from order
        ↓
Send to customer.email  (To = {{email}})
```

Is project mein EmailJS use hota tha:

```js
serviceId: 'service_nzioc7a'
templateId: 'template_e7ha0k3'
publicKey: 'hV25LzOUnqnnf2yMr'   // retail admin: env mein rakho
```

HTML template file (paste EmailJS → Templates → Content):  
`EMAILJS_ORDER_CONFIRMATION_TEMPLATE.html`  
Also see: `EMAILJS_INTEGRATION.md`

Default shipping agar order pe missing ho: **Rs. 249** (`DEFAULT_SHIPPING_PKR`).

### Template variables (structure — flat money keys)

EmailJS / Nodemailer template mein **yeh keys** use karo. Money ke liye nested `cost.shipping` mat use karo — blank aa sakta hai; **flat** `cost_shipping` use karo.

| Variable | Example | Source from order |
|----------|---------|-------------------|
| `email` | `ali@email.com` | `customer.email` (**To** address) |
| `order_id` | `ORD-1710000000000` | `orderNumber` |
| `customer_name` | `Ali Khan` | `customer.name` |
| `customer_phone` | `03xx…` | `customer.phone` |
| `shipping_address` | `House…, Lahore` | `shippingAddress` (ya shippingDetails join) |
| `payment_method` | `Cash on Delivery` | `paymentMethod` |
| `order_date` | `2 March 2026` | `orderDate` (locale `en-PK`) |
| `status_message` | see below | from `status` |
| `website_link` | your shop URL | config / env |
| `orders` | array of line items | see item shape |
| `cost_shipping` | `Rs. 249` | `shipping` → else `shippingCost` → else **249** |
| `cost_tax` | `Rs. 0` | `tax` |
| `cost_total` | `Rs. 9,249` | `totalAmount` |

### Line item shape (`orders[]`)

Har cart line:

```js
{
  image_url: item.imageUrl || 'https://via.placeholder.com/64',
  name: item.productName || 'Product',
  units: quantity,                    // number
  size: size || '',                   // raw
  size_label: size ? ` · Size: ${size}` : '',
  price: 'Rs. 9,000'                  // unitPrice * quantity, formatted
}
```

EmailJS HTML mein typically:

```html
{{#orders}}
  <img src="{{image_url}}" />
  {{name}}{{size_label}} × {{units}} — {{price}}
{{/orders}}
```

### `status_message` map

| Order status | Message |
|--------------|---------|
| `Pending` | We've received your order and will process it soon. |
| `Accepted` | We've accepted your order and will process it shortly. |
| `Shipped` | Your order has been shipped! Tracking details are included below when available. |
| `Delivered` | Thank you for your order. Your order has been delivered. Happy shopping! |
| default | We'll send you tracking information when the order ships. |

### Format helper (money)

```js
const formatPrice = (price) =>
  `Rs. ${(parseFloat(price) || 0).toLocaleString('en-PK', { maximumFractionDigits: 0 })}`;
```

### Cost breakdown helper

```js
const DEFAULT_SHIPPING_PKR = 249;

function getOrderCostBreakdown(order = {}) {
  const items = order.items || [];
  const itemsSubtotal = items.reduce(
    (sum, i) => sum + (parseFloat(i.unitPrice) || 0) * (parseInt(i.quantity, 10) || 0),
    0
  );

  let shipping;
  if (order.shipping != null && order.shipping !== '') {
    shipping = parseFloat(order.shipping) || 0;
  } else if (order.shippingCost != null && order.shippingCost !== '') {
    shipping = parseFloat(order.shippingCost) || 0;
  } else {
    shipping = DEFAULT_SHIPPING_PKR;
  }

  const tax = parseFloat(order.tax ?? 0) || 0;
  const subtotal = parseFloat(order.subtotal) || itemsSubtotal;
  const total = parseFloat(order.totalAmount) || subtotal + shipping + tax;

  return {
    subtotal: Math.round(subtotal),
    shipping: Math.round(shipping),
    tax: Math.round(tax),
    total: Math.round(total),
  };
}
```

### Payload example (send ke waqt)

```js
{
  order_id: 'ORD-1710000000000',
  email: 'ali@email.com',           // EmailJS "To Email" = {{email}}
  customer_name: 'Ali Khan',
  customer_phone: '03001234567',
  shipping_address: 'Street 1, Lahore, Punjab, Pakistan',
  payment_method: 'Cash on Delivery',
  order_date: '2 March 2026',
  status_message: "We've received your order and will process it soon.",
  website_link: 'https://your-shop.com',
  orders: [
    {
      image_url: 'https://res.cloudinary.com/.../hoodie.jpg',
      name: 'Winter Hoodie',
      units: 2,
      size: 'L',
      size_label: ' · Size: L',
      price: 'Rs. 9,000'
    }
  ],
  cost_shipping: 'Rs. 249',
  cost_tax: 'Rs. 0',
  cost_total: 'Rs. 9,249'
}
```

### Website checkout — recommended sequence

```js
// 1) Validate customer.email
// 2) Create order in Mongo (status: Pending)
const order = await Order.create({ ...checkoutBody, status: 'Pending', orderNumber });

// 3) Send confirmation to customer (await or queue)
await sendOrderConfirmationEmail(order);
// EmailJS: emailjs.send(serviceId, templateId, templateParams)
// OR backend: nodemailer / Resend with same template params
```

### Retail admin — resend

- Button: **Send confirmation email**  
- Confirm dialog pehle  
- Same `formatOrderForEmail(order)` + send  
- Success toast / error if no email  

### EmailJS dashboard checklist

- [ ] Service + template created  
- [ ] Template **To Email** = `{{email}}`  
- [ ] HTML uses `{{cost_shipping}}`, `{{cost_tax}}`, `{{cost_total}}` (flat)  
- [ ] `{{#orders}}...{{/orders}}` loop for items  
- [ ] Public key / service ID in env (not hardcoded in public repos if possible)  

### Alternative (Mongo backend — better for production)

Checkout API ke andar:

```js
// after Order.create
await transporter.sendMail({
  to: order.customer.email,
  subject: `Order confirmed — ${order.orderNumber}`,
  html: renderOrderEmailHtml(templateParams), // same fields as above
});
```

Secrets (`SMTP_*` / Resend API key) sirf **server** pe.

---

# PART B — REVIEWS

## 1) Moderation flow

```
Website submit → status: pending
Admin Approve  → status: approved  → website pe show
Admin Reject   → status: rejected  → hide
Admin Delete   → remove document
```

Website **sirf `approved`** reviews dikhaye.

## 2) Review document shape

```json
{
  "productId": "mongoProductId",
  "productName": "Winter Hoodie",
  "customerName": "Sara",
  "customerEmail": "sara@email.com",
  "rating": 5,
  "reviewTitle": "Great quality",
  "reviewText": "Fit was perfect…",
  "status": "pending",
  "createdAt": "...",
  "updatedAt": "..."
}
```

Statuses (lowercase in this project): **`pending` | `approved` | `rejected`**

### Mongoose sketch

```js
const reviewSchema = new mongoose.Schema({
  productId: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
  productName: String,
  customerName: String,
  customerEmail: String,
  rating: { type: Number, min: 1, max: 5, required: true },
  reviewTitle: String,
  reviewText: { type: String, required: true },
  status: {
    type: String,
    enum: ['pending', 'approved', 'rejected'],
    default: 'pending',
  },
}, { timestamps: true });
```

## 3) Website API

`POST /api/reviews` — create with `status: 'pending'`  
`GET /api/reviews?productId=...&status=approved` — public product page  

## 4) Admin APIs

| Method | Endpoint | Purpose |
|--------|----------|---------|
| `GET` | `/api/reviews?status=pending` | Moderation queue (default pending) |
| `PATCH` | `/api/reviews/:id/status` | `{ "status": "approved" }` |
| `DELETE` | `/api/reviews/:id` | Hard delete |

## 5) Admin UI checklist (Reviews page)

- [ ] Default filter: **pending**  
- [ ] Filters: All / pending / approved / rejected  
- [ ] Search: customer, product, title, text  
- [ ] Card: avatar initial, name, email, product, stars, title, text, date  
- [ ] Actions (pending): **Approve** / **Reject**  
- [ ] Actions (any): **Delete**  
- [ ] Confirm dialog before each action  

---

# PART C — Homepage slider (optional)

Is panel mein `sliders` collection + admin CRUD + Cloudinary image tha.  
Agar retail admin website banners manage kare:

```json
{
  "heading": "...",
  "subheading": "...",
  "imageUrl": "https://res.cloudinary.com/...",
  "ctaText": "Shop now",
  "ctaLink": "/shop",
  "status": true,
  "order": 0
}
```

Website: `GET /api/sliders?status=true` sorted by `order`.  
Images: see `CLOUDINARY_PRODUCT_IMAGES_README.md`.

---

# PART D — Wire retail admin (step list)

1. Mongo models: `Order`, `Review` (+ optional `Slider`)  
2. Website checkout → `POST /orders` (`Pending`) — **require `customer.email`**  
3. Right after create → send confirmation email to that email (template vars above)  
4. Website review form → `POST /reviews` (`pending`)  
5. Admin Orders page → list, detail, status PATCH, confirm dialog, **resend email**  
6. On Accept → stock logic (if shared)  
7. Admin Reviews page → approve / reject / delete  
8. Website product page → only `approved` reviews  
9. Env: Mongo URI, Cloudinary, EmailJS / SMTP keys  
10. Paste HTML from `EMAILJS_ORDER_CONFIRMATION_TEMPLATE.html` into EmailJS (agar EmailJS use karo)  

---

# Reference — files that used to live here

| Area | Old path in this repo |
|------|------------------------|
| Orders UI | `client/src/pages/Orders.jsx` |
| Reviews UI | `client/src/pages/Reviews.jsx` |
| Slider UI | `client/src/pages/Slider.jsx` |
| Firestore APIs | `client/src/services/api.js` → Orders / Reviews / Sliders / `getOnlineSalesStats` |
| Email | `client/src/services/emailService.js` |
| Dashboard online widgets | `client/src/pages/Dashboard.jsx` (removed) |

Firestore collection names were: **`orders`**, **`reviews`**, **`sliders`**.

---

## Goal

**Website** checkout (customer email included) → order save + **confirmation email to customer** → **Retail Mongo admin** list / confirm / resend email / moderate reviews → **Website** status + approved reviews reflect.
