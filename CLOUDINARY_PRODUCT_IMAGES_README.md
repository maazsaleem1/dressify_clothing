# Cloudinary — Product Images (Retail Admin → Website)

Yeh guide **Dressify inventory-dashboard** se nikaali gayi hai. Isko copy karke apne **retail shop admin panel** (MongoDB) mein use karo taake:

1. Admin se product add ho  
2. Product ki image Cloudinary pe upload ho  
3. MongoDB mein sirf **image URL** save ho  
4. Website product page pe woh image show ho  

---

## Flow (simple)

```
[Admin: select image]
        ↓
[Browser → Cloudinary unsigned upload]
        ↓
[Cloudinary returns secure_url]
        ↓
[Save product in MongoDB: { imageUrl, images: [...] }]
        ↓
[Website: <img src={product.imageUrl} />]
```

**Important:** Image file MongoDB / server pe mat bhejo. Pehle Cloudinary pe upload, phir URL product ke sath save karo.

---

## 1) Cloudinary setup (Dashboard)

1. [Cloudinary Console](https://cloudinary.com/console) login  
2. **Cloud name** note karo (is project mein: `dayk0emgr`)  
3. **Settings → Upload → Upload presets → Add upload preset**  
4. Signing mode: **Unsigned**  
5. Preset name exact rakhna (is project mein: `upload pics`)  
6. Optional: folder = `retail-shop/products` (ya `upload pics/inventory`)  

> API Secret kabhi frontend / React code mein mat dalo. Unsigned preset client-side upload ke liye safe pattern hai.

---

## 2) Env variables (retail admin frontend)

`.env` / `.env.local`:

```env
VITE_CLOUDINARY_CLOUD_NAME=dayk0emgr
VITE_CLOUDINARY_UPLOAD_PRESET=upload pics
VITE_CLOUDINARY_FOLDER=retail-shop/products
```

Apna cloud name / preset change kar sakte ho — names **exact** match hone chahiye.

---

## 3) Upload helper — `src/services/cloudinary.js`

```js
const CLOUDINARY_CONFIG = {
  cloudName: import.meta.env.VITE_CLOUDINARY_CLOUD_NAME,
  uploadPreset: import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET,
  folder: import.meta.env.VITE_CLOUDINARY_FOLDER || 'retail-shop/products',
};

/**
 * Upload image to Cloudinary (unsigned)
 * @param {File} file
 * @param {string} [folder]
 * @returns {Promise<string>} secure_url
 */
export async function uploadImageToCloudinary(
  file,
  folder = CLOUDINARY_CONFIG.folder
) {
  const formData = new FormData();
  formData.append('file', file);
  formData.append('upload_preset', CLOUDINARY_CONFIG.uploadPreset);
  formData.append('folder', folder);

  const response = await fetch(
    `https://api.cloudinary.com/v1_1/${CLOUDINARY_CONFIG.cloudName}/image/upload`,
    {
      method: 'POST',
      body: formData,
    }
  );

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.error?.message || 'Failed to upload image');
  }

  const data = await response.json();
  return data.secure_url; // e.g. https://res.cloudinary.com/.../image.jpg
}
```

---

## 4) Product form mein use (React)

### Single main image

```jsx
import { uploadImageToCloudinary } from '../services/cloudinary';

async function onFileChange(e, setForm) {
  const file = e.target.files?.[0];
  if (!file) return;
  if (!file.type.startsWith('image/')) {
    alert('Please select a valid image');
    return;
  }
  if (file.size > 10 * 1024 * 1024) {
    alert('Max 10MB');
    return;
  }

  const url = await uploadImageToCloudinary(file, 'retail-shop/products');
  setForm((prev) => ({ ...prev, imageUrl: url }));
}
```

```jsx
<input type="file" accept="image/*" onChange={(e) => onFileChange(e, setForm)} />
{form.imageUrl && <img src={form.imageUrl} alt="Preview" width={200} />}
```

### Multiple gallery images (optional)

```js
// form.images = string[] of Cloudinary URLs
const url = await uploadImageToCloudinary(file, 'retail-shop/products');
setForm((prev) => ({
  ...prev,
  images: [...(prev.images || []), url].slice(0, 4), // max 4
}));
```

Is project (Inventory) mein pattern:

| Field | Purpose |
|--------|---------|
| `imageUrl` | Main / thumbnail |
| `productImages[]` | Extra gallery (front, back, close-up) — up to 4 |

Retail admin mein names chahein to `imageUrl` + `images` rakh lo — website API se same fields map karo.

---

## 5) MongoDB product document (example)

Product **create/update** API body:

```json
{
  "name": "Winter Hoodie",
  "price": 4500,
  "description": "...",
  "imageUrl": "https://res.cloudinary.com/dayk0emgr/image/upload/v123/retail-shop/products/abc.jpg",
  "images": [
    "https://res.cloudinary.com/dayk0emgr/image/upload/v123/retail-shop/products/front.jpg",
    "https://res.cloudinary.com/dayk0emgr/image/upload/v123/retail-shop/products/back.jpg"
  ],
  "isPublished": true
}
```

Mongoose sketch:

```js
const productSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    price: { type: Number, required: true },
    description: String,
    imageUrl: { type: String, default: '' },
    images: [{ type: String }],
    isPublished: { type: Boolean, default: false },
  },
  { timestamps: true }
);
```

Empty strings filter karke save karo:

```js
const images = (req.body.images || []).filter((u) => u && String(u).trim());
```

---

## 6) Website pe show

Public products API se published products lao, phir:

```jsx
{/* Listing card */}
<img src={product.imageUrl} alt={product.name} />

{/* Product detail gallery */}
<img src={product.imageUrl} alt={product.name} />
{product.images?.map((src) => (
  <img key={src} src={src} alt="" />
))}
```

Optional Cloudinary transforms (resize/quality):

```
https://res.cloudinary.com/<cloud>/image/upload/w_600,c_fill,q_auto,f_auto/<public_id>
```

---

## 7) Checklist — admin → website

- [ ] Cloudinary unsigned preset ready  
- [ ] Admin env: `CLOUD_NAME` + `UPLOAD_PRESET`  
- [ ] Add Product form: file pick → upload → `imageUrl` state  
- [ ] Save product API: MongoDB mein URLs only  
- [ ] `isPublished: true` products website API pe return  
- [ ] Website `<img src={imageUrl}>`  
- [ ] CORS / domain agar Cloudinary restricted ho to allow website + admin domains  

---

## 8) Common errors

| Error | Fix |
|--------|-----|
| `Invalid upload preset` | Preset name exact + **Unsigned** |
| `Upload preset must be whitelisted for unsigned uploads` | Dashboard mein unsigned enable |
| Image select pe kuch nahi | Network tab: Cloudinary POST fail? |
| Website blank image | Mongo mein URL empty / wrong field name |
| CORS | Rare for Cloudinary upload; check fetch URL |

---

## 9) Security notes

- Frontend pe **sirf** `cloudName` + unsigned `uploadPreset`  
- Delete image / signed upload → **backend** pe API secret se  
- Preset pe folder / max file size / allowed formats lock kar sakte ho Cloudinary settings se  

---

## 10) Is repo se reference files

Copy / adapt from Dressify inventory-dashboard:

| File | Role |
|------|------|
| `client/src/services/cloudinary.js` | Upload helper |
| `client/src/components/ImageUpload.jsx` | UI (preview, change, remove, 10MB limit) |
| `client/src/pages/Inventory.jsx` | `imageUrl` + `productImages[0..3]` usage |

Folders used here:

- Inventory products → `upload pics/inventory`  
- Brands → `upload pics/brands`  
- Categories → `upload pics/categories`  
- Slider → `upload pics/slider`  

Retail admin ke liye recommend: `retail-shop/products`.

---

## Goal (aap ka use-case)

**Retail shop admin panel** se product add → image Cloudinary → MongoDB URL → **website pe show**.

Agar next step chahiye: isi README ke mutabiq retail admin repo mein `cloudinary.js` + `ImageUpload` paste karke product form wire karo.
