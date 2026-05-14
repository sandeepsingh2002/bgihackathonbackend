# Supply Chain Traceability Flow Diagrams

This document visualizes the current system vs. the refactored system.

---

## Current System (Before Refactoring)

### Current Data Flow - Problem Areas

```
┌─────────────┐
│  PRODUCER   │
└──────┬──────┘
       │
       ├─── Creates RawMaterialLot ✓ (Good)
       │
       └─── Creates Product ❌ (Confusing - producer shouldn't make finished products)
             │
             └─── Product has uniqueProductId, traceId, qrCodeUrl
                  (but no clear lineage to raw materials)

┌────────────────┐
│ MANUFACTURER   │
└────────┬───────┘
         │
         ├─── Creates Product ❌ (Legacy catalog CRUD)
         │    │
         │    └─── Has traceId but separate from batch
         │
         └─── Creates ProductionBatch ✓ (Good)
              │
              └─── Has inputs linking to RawMaterialLots ✓
                   (but separate from Product model)

PROBLEM: Two competing models (Product vs ProductionBatch)
PROBLEM: No clear canonical path for traceability
PROBLEM: Product model is overloaded with catalog + trace concerns
```

### Current Profile Payloads - Too Heavy

```
ProducerProfile {
  ✓ businessName
  ✓ producerType
  ✓ address fields
  ✓ contact fields
  
  ❌ businessLicenseUrl        // Should be separate
  ❌ certificationUrls[]       // Should be separate
  ❌ farmPhotosUrls[]          // Should be separate
  ❌ totalAcres                // Metadata, not core
  ❌ primaryCrops[]            // Metadata, not core
  ❌ certifications[]          // Should be separate
}

Total fields: 20+
Problem: Profile creation is complex, mixes identity with documents
```

### Current API - Too Many Product Routes

```
Producers:
  POST   /producers/me/products          ❌ Remove
  GET    /producers/me/products          ❌ Remove

Manufacturers:
  POST   /manufacturers/me/products      ❌ Remove
  GET    /manufacturers/me/products      ❌ Remove
  GET    /manufacturers/me/products/{id} ❌ Remove
  PATCH  /manufacturers/me/products/{id} ❌ Remove
  DELETE /manufacturers/me/products/{id} ❌ Remove
  GET    /manufacturers/me/products/{id}/qr ❌ Remove
  GET    /manufacturers/me/products/{id}/timeline ❌ Remove

Total: 9 confusing endpoints that compete with production batch flow
```

---

## Refactored System (After Changes)

### New Data Flow - Single Canonical Path

```
┌─────────────┐
│  PRODUCER   │
└──────┬──────┘
       │
       └─── Creates RawMaterialLot
             │
             ├─── traceId: "RM-12345"
             ├─── materialName: "Organic Wheat"
             ├─── quantity: 1000 kg
             ├─── harvestDate: 2024-01-15
             └─── qrCodeUrl: Generated

                    ↓

┌────────────────┐
│ MANUFACTURER   │ Receives raw materials
└────────┬───────┘
         │
         ├─── Confirms Receipt
         │    POST /manufacturers/me/receipts/{id}/confirm
         │    {
         │      quantityReceived: 1000,
         │      condition: "GOOD"
         │    }
         │
         ├─── Creates Inventory Entry
         │    InventoryItem {
         │      traceId: "RM-12345",
         │      quantity: 1000,
         │      location: "Warehouse-A"
         │    }
         │
         └─── Creates ProductionBatch (final product)
              POST /manufacturers/me/production-batches
              {
                batchNumber: "PB-2024-001",
                productName: "Whole Wheat Flour",
                quantityProduced: 800,
                inputs: [
                  { rawMaterialLotId: "RM-12345", quantityUsed: 1000 }
                ]
              }
              │
              ├─── traceId: "PB-2024-001" (canonical ID)
              ├─── qrPayload: { traceId, batchNumber, expiryDate }
              ├─── qrSignature: HMAC(payload)
              └─── Links to RawMaterialLots via ProductionBatchInput

                    ↓

┌────────────────┐
│  DISTRIBUTOR   │ Receives shipment
└────────┬───────┘
         │
         ├─── Manufacturer creates shipment
         │    POST /manufacturers/me/shipments
         │    {
         │      distributorId: "...",
         │      items: [
         │        { traceId: "PB-2024-001", quantity: 100 }
         │      ]
         │    }
         │
         ├─── Distributor confirms receipt
         │    POST /distributors/me/receipts/{shipmentId}/confirm
         │    {
         │      quantityReceived: 100,
         │      condition: "GOOD",
         │      locationId: "warehouse-mumbai"
         │    }
         │
         ├─── Logs shipment events
         │    POST /distributors/me/shipments/{id}/events
         │    {
         │      eventType: "ARRIVED_AT_WAREHOUSE",
         │      location: "Mumbai Warehouse"
         │    }
         │
         └─── Updates inventory
              InventoryItem {
                traceId: "PB-2024-001",
                quantity: 100,
                warehouseId: "warehouse-mumbai"
              }

                    ↓

┌────────────────┐
│   RETAILER     │ Receives from distributor
└────────┬───────┘
         │
         ├─── Confirms receipt
         │    POST /retailers/me/receipts/{shipmentId}/confirm
         │
         ├─── Updates inventory
         │    InventoryItem {
         │      traceId: "PB-2024-001",
         │      quantity: 100,
         │      storeId: "store-bangalore"
         │    }
         │
         └─── Shelves product
              POST /retailers/me/stores/{id}/stock
              {
                items: [
                  { traceId: "PB-2024-001", quantity: 100 }
                ]
              }

                    ↓

┌────────────────┐
│   CONSUMER     │ Scans QR code
└────────┬───────┘
         │
         └─── Scans package
              GET /trace/PB-2024-001
              
              Returns complete lineage:
              {
                traceId: "PB-2024-001",
                productionBatch: {
                  batchNumber: "PB-2024-001",
                  productName: "Whole Wheat Flour",
                  manufacturingDate: "2024-01-20",
                  manufacturer: { businessName: "ABC Mills" }
                },
                rawMaterialLots: [
                  {
                    traceId: "RM-12345",
                    materialName: "Organic Wheat",
                    producer: { businessName: "Green Farms" },
                    harvestDate: "2024-01-15"
                  }
                ],
                journey: [
                  { event: "RAW_MATERIAL_HARVESTED", actor: "Green Farms", date: "..." },
                  { event: "PRODUCTION_COMPLETED", actor: "ABC Mills", date: "..." },
                  { event: "DISTRIBUTOR_RECEIVED", actor: "XYZ Logistics", date: "..." },
                  { event: "RETAILER_RECEIVED", actor: "SuperMart", date: "..." }
                ]
              }
```

### New Profile Payloads - Lean and Clean

```
ProducerProfile {
  ✓ businessName
  ✓ producerType
  ✓ registrationNo
  ✓ gstNumber
  ✓ address fields (6 fields)
  ✓ contact fields (3 fields)
  ✓ geoLat, geoLng
  ✓ website (optional)
}

Total core fields: 15
Total optional fields: 3

Documents stored separately in VerificationDocument model:
  VerificationDocument {
    entityType: "PRODUCER",
    entityId: "producer-uuid",
    documentType: "BUSINESS_LICENSE",
    documentUrl: "s3://...",
    status: "PENDING"
  }

Result: Profile creation is simple, documents are managed separately
```

### New API Structure - Clear and Focused

```
═══════════════════════════════════════════════════════
PRODUCERS - Raw Material Sources
═══════════════════════════════════════════════════════

✓ POST   /producers/me/raw-material-lots
✓ GET    /producers/me/raw-material-lots
✓ GET    /producers/me/raw-material-lots/{id}

✓ POST   /producers/me/documents (new)
✓ GET    /producers/me/documents (new)

═══════════════════════════════════════════════════════
MANUFACTURERS - Production and Shipment
═══════════════════════════════════════════════════════

✓ POST   /manufacturers/me/production-batches
✓ GET    /manufacturers/me/production-batches
✓ GET    /manufacturers/me/production-batches/{id}

✅ POST   /manufacturers/me/production-batches/{id}/inputs (new)
✅ GET    /manufacturers/me/production-batches/{id}/inputs (new)

✅ POST   /manufacturers/me/receipts/{id}/confirm (new)

✅ GET    /manufacturers/me/inventory (new)
✅ POST   /manufacturers/me/inventory/move (new)
✅ POST   /manufacturers/me/inventory/adjust (new)

✓ POST   /manufacturers/me/shipments
✓ POST   /manufacturers/me/shipments/{id}/dispatch

═══════════════════════════════════════════════════════
DISTRIBUTORS - Logistics and Warehousing
═══════════════════════════════════════════════════════

✓ GET    /distributors/me/warehouses
✓ POST   /distributors/me/warehouses

✓ GET    /distributors/me/vehicles
✓ POST   /distributors/me/vehicles

✓ POST   /distributors/me/shipments
✓ POST   /distributors/me/shipments/{id}/dispatch
✓ POST   /distributors/me/shipments/{id}/receive

✅ POST   /distributors/me/receipts/{shipmentId}/confirm (new)

✅ POST   /distributors/me/shipments/{id}/events (new)
✅ GET    /shipments/{id}/events (new)

✅ GET    /distributors/me/inventory (new)
✅ POST   /distributors/me/inventory/move (new)

═══════════════════════════════════════════════════════
RETAILERS - Stores and Sales
═══════════════════════════════════════════════════════

✓ GET    /retailers/me/stores
✓ POST   /retailers/me/stores

✓ POST   /retailers/me/stores/{id}/stock

✅ POST   /retailers/me/receipts/{shipmentId}/confirm (new)

✅ GET    /retailers/me/inventory (new)

═══════════════════════════════════════════════════════
PUBLIC TRACE - Consumer Visibility
═══════════════════════════════════════════════════════

✓ GET    /trace/{traceId}
✓ GET    /events/trace/{traceId}

✅ GET    /trace/{traceId}/lineage (new)
✅ GET    /trace/{traceId}/qr (new)
✅ POST   /trace/{traceId}/validate (new)

⚠️  GET    /scan/{uniqueProductId} (deprecated, kept for compatibility)
```

---

## Key Improvements Visualized

### Improvement 1: Single Trace Path

**Before:**
```
Product (uniqueProductId) → confusing
       ↓
ProductionBatch (traceId) → separate system
       ↓
Which one is canonical? 🤷
```

**After:**
```
RawMaterialLot (traceId: RM-xxx)
       ↓
ProductionBatch (traceId: PB-xxx) ← CANONICAL
       ↓
All systems use same traceId ✓
```

### Improvement 2: Explicit Receipts

**Before:**
```
Shipment created → dispatched → ??? → received (magic happens)
```

**After:**
```
Shipment created
       ↓
POST /shipments/{id}/dispatch
       ↓
POST /receipts/{id}/confirm {
  quantityReceived: 100,
  condition: "GOOD",
  locationId: "warehouse-1"
}
       ↓
Inventory automatically updated
ChainEvent automatically created
```

### Improvement 3: Inventory Visibility

**Before:**
```
Inventory exists but not exposed via API
Where is my stock? 🤷
```

**After:**
```
GET /manufacturers/me/inventory
→ [
    {
      traceId: "PB-2024-001",
      quantity: 500,
      location: "Warehouse-A",
      availableQuantity: 500
    }
  ]

POST /manufacturers/me/inventory/move {
  inventoryItemId: "...",
  toLocation: "Warehouse-B",
  quantity: 100
}
→ Movement logged, audit trail created
```

### Improvement 4: Complete Lineage

**Before:**
```
GET /trace/{traceId}
→ Shows current item only
No lineage to raw materials ❌
```

**After:**
```
GET /trace/{traceId}/lineage
→ {
    productionBatch: { ... },
    rawMaterialLots: [
      { traceId: "RM-001", producer: "Farm A" },
      { traceId: "RM-002", producer: "Farm B" }
    ],
    shipments: [ ... ],
    events: [
      { eventType: "RAW_MATERIAL_HARVESTED", timestamp: "..." },
      { eventType: "PRODUCTION_COMPLETED", timestamp: "..." },
      { eventType: "DISTRIBUTOR_RECEIVED", timestamp: "..." },
      { eventType: "RETAILER_RECEIVED", timestamp: "..." }
    ]
  }

Complete transparency! ✓
```

---

## Database Schema Comparison

### Before: Overloaded Models

```
Product {
  id
  uniqueProductId    ← unique to Product
  traceId            ← overlaps with ProductionBatch.traceId
  producerId         ← wait, producer makes finished products?
  manufacturerId
  name
  description
  category
  batchNumber        ← overlaps with ProductionBatch.batchNumber
  manufacturingDate
  expiryDate
  ... 25 more fields
  
  Problem: Doing too much, competing with ProductionBatch
}

ProductionBatch {
  id
  traceId            ← same concept as Product.traceId
  batchNumber        ← same concept as Product.batchNumber
  manufacturingDate
  ... production-specific fields
  
  Problem: Why have both Product and ProductionBatch?
}

ProducerProfile {
  businessName
  producerType
  businessLicenseUrl    ← should be separate
  certificationUrls     ← should be separate
  farmPhotosUrls        ← should be separate
  ... 20+ fields
  
  Problem: Profile is a document dump
}
```

### After: Clean Separation

```
RawMaterialLot {
  id
  traceId            ← canonical for raw materials
  producerId
  materialName
  quantity
  harvestDate
  ... raw-material-specific fields
  
  Purpose: Producer's traceable lots
}

ProductionBatch {
  id
  traceId            ← canonical for finished products
  manufacturerId
  batchNumber
  productName
  quantityProduced
  manufacturingDate
  ... production-specific fields
  
  Purpose: Manufacturer's traceable batches (THE source of truth)
}

ProductionBatchInput {
  productionBatchId
  rawMaterialLotId   ← links batches to raw materials
  quantityUsed
  
  Purpose: Explicit lineage tracking
}

ProducerProfile {
  businessName
  producerType
  registrationNo
  gstNumber
  address fields
  contact fields
  
  Purpose: Essential business identity only (15 fields)
}

VerificationDocument {
  entityType
  entityId
  documentType
  documentUrl
  status
  
  Purpose: Store all documents separately
}

ReceiptConfirmation {
  shipmentId
  receiverType
  receiverId
  quantityReceived
  condition
  locationId
  
  Purpose: Explicit handoff confirmation
}

InventoryItem {
  traceId
  ownerType
  ownerId
  quantity
  availableQuantity
  warehouseId / storeId
  
  Purpose: Real-time stock visibility
}

InventoryMovement {
  inventoryItemId
  movementType
  quantity
  fromLocation
  toLocation
  performedBy
  reason
  
  Purpose: Audit trail for all movements
}
```

---

## Consumer Experience Comparison

### Before: Limited Information

```
Consumer scans QR code
       ↓
GET /scan/{uniqueProductId}
       ↓
{
  name: "Whole Wheat Flour",
  batchNumber: "B123",
  manufacturingDate: "2024-01-20",
  expiryDate: "2024-07-20",
  manufacturer: "ABC Mills"
}

❌ No information about raw materials
❌ No journey/timeline
❌ No lineage to producer
```

### After: Complete Transparency

```
Consumer scans QR code
       ↓
GET /trace/PB-2024-001
       ↓
{
  traceId: "PB-2024-001",
  productName: "Whole Wheat Flour",
  batchNumber: "PB-2024-001",
  manufacturingDate: "2024-01-20",
  expiryDate: "2024-07-20",
  
  manufacturer: {
    businessName: "ABC Mills",
    city: "Bangalore",
    verificationStatus: "VERIFIED"
  },
  
  rawMaterials: [
    {
      traceId: "RM-12345",
      materialName: "Organic Wheat",
      quantity: 1000,
      harvestDate: "2024-01-15",
      producer: {
        businessName: "Green Farms",
        city: "Punjab",
        producerType: "FARM"
      }
    }
  ],
  
  journey: [
    {
      eventType: "RAW_MATERIAL_HARVESTED",
      timestamp: "2024-01-15T08:00:00Z",
      actor: "Green Farms",
      location: "Punjab"
    },
    {
      eventType: "PRODUCTION_COMPLETED",
      timestamp: "2024-01-20T14:30:00Z",
      actor: "ABC Mills",
      location: "Bangalore"
    },
    {
      eventType: "DISTRIBUTOR_RECEIVED",
      timestamp: "2024-01-22T10:00:00Z",
      actor: "XYZ Logistics",
      location: "Mumbai Warehouse"
    },
    {
      eventType: "RETAILER_RECEIVED",
      timestamp: "2024-01-25T09:00:00Z",
      actor: "SuperMart",
      location: "Bangalore Store"
    }
  ],
  
  currentLocation: {
    type: "RETAILER",
    name: "SuperMart",
    address: "MG Road, Bangalore"
  }
}

✓ Complete lineage
✓ Full journey timeline
✓ Current location
✓ All actors verified
```

---

## Summary: The Refactoring Impact

| Aspect | Before | After | Improvement |
|--------|--------|-------|-------------|
| **Trace Path** | Confusing (Product vs Batch) | Clear (Batch is canonical) | ✅ 100% clarity |
| **Profile Fields** | 20+ fields with documents | 15 core fields only | ✅ 40% reduction |
| **Product Endpoints** | 9 confusing endpoints | 0 (use batches) | ✅ Eliminated confusion |
| **Receipt Tracking** | Implicit | Explicit with confirmation | ✅ Full audit trail |
| **Inventory Visibility** | Hidden | First-class API resource | ✅ Real-time visibility |
| **Lineage Retrieval** | Not available | Complete raw→final path | ✅ Full transparency |
| **QR Management** | Basic URL only | Signed, validated, rotatable | ✅ Security enhanced |
| **Document Management** | Mixed with profiles | Separate upload system | ✅ Clean separation |

---

## Implementation Strategy: Incremental and Safe

```
Week 1-2: Foundation
├── Add new models (VerificationDocument, ReceiptConfirmation)
├── Simplify profile schemas
└── Deprecate product endpoints (don't remove yet)

Week 3-4: Core Features
├── Add receipt confirmation endpoints
├── Add inventory management endpoints
└── Add lineage retrieval

Week 5-6: Enhancement
├── Add shipment tracking events
├── Add QR management
└── Add document upload system

Week 7+: Migration & Cleanup
├── Migrate existing data
├── Remove deprecated endpoints
└── Full production deployment

At each step: Test, document, deploy to staging
```

This approach ensures you can:
- Deploy working code at any time
- Maintain backward compatibility
- Get feedback early and often
- Minimize risk of breaking changes
