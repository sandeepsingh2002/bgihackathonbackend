# Supply Chain Traceability Refactoring Checklist

This document provides a concrete implementation plan for refactoring the backend into a proper supply-chain traceability system.

## Overview

The goal is to:
1. **Simplify profiles** by removing document-heavy fields
2. **Remove duplicate/legacy product CRUD routes** and focus on `RawMaterialLot` → `ProductionBatch` flow
3. **Add missing chain-specific APIs** for receipts, inventory, lineage, and shipment tracking
4. **Make `traceId` the canonical identifier** for the public trace system

---

## Phase 1: Prisma Schema Changes

### 1.1 Remove Document Fields from Profile Models

**Goal:** Move document storage out of profile tables into separate verification/document tables.

#### Files to modify:
- `prisma/schema.prisma`

#### Changes:

**ProducerProfile** - Remove these fields:
- [ ] `businessLicenseUrl` → move to `VerificationDocument`
- [ ] `certificationUrls` → move to `VerificationDocument`
- [ ] `farmPhotosUrls` → move to `VerificationDocument`
- [ ] `totalAcres` → optional field, keep or move to metadata
- [ ] `primaryCrops` → optional field, keep or move to metadata
- [ ] `certifications` → move to `VerificationDocument`

**ManufacturerProfile** - Remove these fields:
- [ ] `businessLicenseUrl` → move to `VerificationDocument`
- [ ] `certificationUrls` → move to `VerificationDocument`
- [ ] `facilityPhotosUrls` → move to `VerificationDocument`
- [ ] `productCategories` → optional metadata
- [ ] `certifications` → move to `VerificationDocument`
- [ ] `annualCapacity` → optional metadata

**DistributorProfile** - Remove these fields:
- [ ] `businessLicenseUrl` → move to `VerificationDocument`
- [ ] `certificationUrls` → move to `VerificationDocument`
- [ ] `fleetSize` → optional metadata
- [ ] `coldChainCapable` → keep or move to metadata
- [ ] `coverageStates` → optional metadata

**RetailerProfile** - Remove these fields:
- [ ] `businessLicenseUrl` → move to `VerificationDocument`
- [ ] `certificationUrls` → move to `VerificationDocument`
- [ ] `totalOutlets` → optional metadata

**ConsumerProfile** - Already minimal, no changes needed ✓

#### New Model: VerificationDocument

```prisma
model VerificationDocument {
  id            String   @id @default(uuid())
  entityType    String   // PRODUCER, MANUFACTURER, DISTRIBUTOR, RETAILER
  entityId      String
  documentType  String   // BUSINESS_LICENSE, CERTIFICATION, FACILITY_PHOTO, etc.
  documentUrl   String
  documentName  String?
  uploadedAt    DateTime @default(now())
  verifiedAt    DateTime?
  verifiedById  String?
  status        String   @default("PENDING") // PENDING, APPROVED, REJECTED

  @@index([entityType, entityId])
}
```

### 1.2 Add Receipt Confirmation Model

```prisma
model ReceiptConfirmation {
  id                String   @id @default(uuid())
  shipmentId        String   @unique
  receiverType      String   // MANUFACTURER, DISTRIBUTOR, RETAILER
  receiverId        String
  confirmedBy       String
  confirmedAt       DateTime @default(now())
  quantityReceived  Float
  condition         String   // GOOD, DAMAGED, PARTIAL
  locationId        String?  // warehouse or store ID
  notes             String?
  metadata          Json?

  @@index([receiverType, receiverId])
  @@index([shipmentId])
}
```

### 1.3 Enhance ChainEvent for Shipment Tracking

Already exists but needs standardized `eventType` values:

```
Suggested eventTypes:
- RAW_MATERIAL_HARVESTED
- RAW_MATERIAL_DISPATCHED
- RAW_MATERIAL_RECEIVED
- PRODUCTION_STARTED
- PRODUCTION_COMPLETED
- BATCH_DISPATCHED
- IN_TRANSIT
- ARRIVED_AT_WAREHOUSE
- WAREHOUSE_UNLOADED
- DISTRIBUTOR_RECEIVED
- DISPATCHED_TO_RETAILER
- RETAILER_RECEIVED
- SHELVED_FOR_SALE
- SOLD_TO_CONSUMER
- DAMAGED
- RETURNED
- RECALLED
```

**Action Items:**
- [ ] Document standard `eventType` values in code comments or enum
- [ ] Add validation middleware for event types
- [ ] Create event type constants file

### 1.4 Add Inventory Movement Tracking

Already have `InventoryItem` model ✓

**Enhancement needed:**
- [ ] Add `InventoryMovement` model for audit trail

```prisma
model InventoryMovement {
  id                String   @id @default(uuid())
  inventoryItemId   String
  movementType      String   // RECEIVED, DISPATCHED, ADJUSTED, DAMAGED, RETURNED
  quantity          Float
  fromLocation      String?
  toLocation        String?
  performedBy       String
  performedAt       DateTime @default(now())
  reason            String?
  metadata          Json?

  @@index([inventoryItemId])
}
```

### 1.5 Prisma Migration Commands

After schema changes:
```bash
# Create migration
npx prisma migrate dev --name refactor_profiles_and_add_receipt_models

# Generate Prisma Client
npx prisma generate
```

---

## Phase 2: OpenAPI Specification Changes

### 2.1 Update Profile Schemas (Simplify)

**File:** `openapi.yaml`

#### ProducerProfileCreate (Lines 61-125)
- [ ] Remove: `businessLicenseUrl`, `certificationUrls`, `farmPhotosUrls`
- [ ] Remove: `totalAcres`, `primaryCrops`, `certifications`
- [ ] Keep core fields: `businessName`, `producerType`, `registrationNo`, `gstNumber`, address, contact

#### ManufacturerProfileCreate (Lines 225-299)
- [ ] Remove: `businessLicenseUrl`, `certificationUrls`, `facilityPhotosUrls`
- [ ] Remove: `productCategories`, `certifications`, `annualCapacity`
- [ ] Keep core fields: `businessName`, `manufacturerType`, `registrationNo`, `gstNumber`, `fssaiLicenseNo`, address, contact

#### Distributor & Retailer Profile Schemas
- [ ] Simplify similarly to remove document arrays

### 2.2 Remove/Deprecate Legacy Product CRUD Routes

**Routes to deprecate or remove:**

#### Producer Products (Lines 623-650)
- [ ] `POST /producers/me/products` → REMOVE or mark deprecated
- [ ] `GET /producers/me/products` → REMOVE or mark deprecated

#### Manufacturer Products (Lines 766-854)
- [ ] `POST /manufacturers/me/products` → REMOVE
- [ ] `GET /manufacturers/me/products` → REMOVE
- [ ] `GET /manufacturers/me/products/{id}` → REMOVE
- [ ] `PATCH /manufacturers/me/products/{id}` → REMOVE
- [ ] `DELETE /manufacturers/me/products/{id}` → REMOVE
- [ ] `GET /manufacturers/me/products/{id}/qr` → REMOVE
- [ ] `GET /manufacturers/me/products/{id}/timeline` → REMOVE

**Alternative:** Mark these as deprecated and redirect to production batch routes.

### 2.3 Add Receipt Confirmation Endpoints

```yaml
/manufacturers/me/receipts/{receiptId}/confirm:
  post:
    summary: Confirm receipt of raw materials
    tags: [Manufacturers]
    security:
      - bearerAuth: []
    parameters:
      - name: receiptId
        in: path
        required: true
        schema:
          type: string
    requestBody:
      required: true
      content:
        application/json:
          schema:
            type: object
            required:
              - quantityReceived
              - condition
            properties:
              quantityReceived:
                type: number
              condition:
                type: string
                enum: [GOOD, DAMAGED, PARTIAL]
              locationId:
                type: string
              notes:
                type: string
    responses:
      200:
        description: Receipt confirmed

/distributors/me/receipts/{shipmentId}/confirm:
  post:
    summary: Confirm receipt of shipment
    tags: [Distributors]
    # Similar structure to above

/retailers/me/receipts/{shipmentId}/confirm:
  post:
    summary: Confirm receipt of shipment
    tags: [Retailers]
    # Similar structure to above
```

### 2.4 Add Inventory Management Endpoints

```yaml
/manufacturers/me/inventory:
  get:
    summary: List manufacturer inventory
    tags: [Manufacturers]
    security:
      - bearerAuth: []
    parameters:
      - name: page
        in: query
        schema:
          type: integer
      - name: limit
        in: query
        schema:
          type: integer
    responses:
      200:
        description: Inventory list

/manufacturers/me/inventory/move:
  post:
    summary: Move inventory items
    tags: [Manufacturers]
    security:
      - bearerAuth: []
    requestBody:
      required: true
      content:
        application/json:
          schema:
            type: object
            required:
              - inventoryItemId
              - quantity
              - toLocation
            properties:
              inventoryItemId:
                type: string
              quantity:
                type: number
              toLocation:
                type: string
              reason:
                type: string
    responses:
      200:
        description: Inventory moved

/manufacturers/me/inventory/adjust:
  post:
    summary: Adjust inventory quantity
    tags: [Manufacturers]
    security:
      - bearerAuth: []
    requestBody:
      required: true
      content:
        application/json:
          schema:
            type: object
            required:
              - inventoryItemId
              - quantity
              - reason
            properties:
              inventoryItemId:
                type: string
              quantity:
                type: number
              reason:
                type: string
              metadata:
                type: object
    responses:
      200:
        description: Inventory adjusted

# Similar endpoints for Distributors and Retailers
```

### 2.5 Add Batch Lineage Endpoints

```yaml
/manufacturers/me/production-batches/{id}/inputs:
  post:
    summary: Add raw material inputs to batch
    tags: [Manufacturers]
    security:
      - bearerAuth: []
    parameters:
      - name: id
        in: path
        required: true
        schema:
          type: string
    requestBody:
      required: true
      content:
        application/json:
          schema:
            type: object
            required:
              - inputs
            properties:
              inputs:
                type: array
                items:
                  type: object
                  properties:
                    rawMaterialLotId:
                      type: string
                    quantityUsed:
                      type: number
    responses:
      200:
        description: Inputs added

  get:
    summary: Get batch inputs (lineage)
    tags: [Manufacturers]
    security:
      - bearerAuth: []
    parameters:
      - name: id
        in: path
        required: true
        schema:
          type: string
    responses:
      200:
        description: Batch inputs

/trace/{traceId}/lineage:
  get:
    summary: Get complete lineage for trace ID
    tags: [Trace]
    parameters:
      - name: traceId
        in: path
        required: true
        schema:
          type: string
    responses:
      200:
        description: Complete lineage from raw materials to final product
        content:
          application/json:
            schema:
              type: object
              properties:
                traceId:
                  type: string
                productionBatch:
                  type: object
                rawMaterialLots:
                  type: array
                  items:
                    type: object
                shipments:
                  type: array
                  items:
                    type: object
                events:
                  type: array
                  items:
                    type: object
```

### 2.6 Add Shipment Tracking Events

```yaml
/distributors/me/shipments/{id}/events:
  post:
    summary: Log shipment tracking event
    tags: [Distributors]
    security:
      - bearerAuth: []
    parameters:
      - name: id
        in: path
        required: true
        schema:
          type: string
    requestBody:
      required: true
      content:
        application/json:
          schema:
            type: object
            required:
              - eventType
            properties:
              eventType:
                type: string
                enum:
                  - DISPATCHED
                  - IN_TRANSIT
                  - ARRIVED_AT_WAREHOUSE
                  - UNLOADED
                  - RECEIVED
                  - DAMAGED
                  - RETURNED
              location:
                type: string
              notes:
                type: string
              metadata:
                type: object
    responses:
      201:
        description: Event logged

/shipments/{id}/events:
  get:
    summary: Get shipment event timeline
    tags: [Trace]
    parameters:
      - name: id
        in: path
        required: true
        schema:
          type: string
    responses:
      200:
        description: Shipment events
```

### 2.7 Add QR Management Endpoints

```yaml
/trace/{traceId}/qr:
  get:
    summary: Get QR code for trace ID
    tags: [Trace]
    parameters:
      - name: traceId
        in: path
        required: true
        schema:
          type: string
      - name: format
        in: query
        schema:
          type: string
          enum: [PNG, SVG]
          default: PNG
    responses:
      200:
        description: QR code image
        content:
          image/png:
            schema:
              type: string
              format: binary
          image/svg+xml:
            schema:
              type: string

/trace/{traceId}/rotate-qr:
  post:
    summary: Rotate QR signature (security feature)
    tags: [Trace]
    security:
      - bearerAuth: []
    parameters:
      - name: traceId
        in: path
        required: true
        schema:
          type: string
    responses:
      200:
        description: New QR generated

/trace/{traceId}/validate:
  post:
    summary: Validate QR signature
    tags: [Trace]
    parameters:
      - name: traceId
        in: path
        required: true
        schema:
          type: string
    requestBody:
      required: true
      content:
        application/json:
          schema:
            type: object
            required:
              - signature
            properties:
              signature:
                type: string
              payload:
                type: object
    responses:
      200:
        description: Validation result
        content:
          application/json:
            schema:
              type: object
              properties:
                valid:
                  type: boolean
                message:
                  type: string
```

### 2.8 Add Document Upload Endpoints (Separate from Profile)

```yaml
/producers/me/documents:
  post:
    summary: Upload verification document
    tags: [Producers]
    security:
      - bearerAuth: []
    requestBody:
      required: true
      content:
        multipart/form-data:
          schema:
            type: object
            required:
              - documentType
              - file
            properties:
              documentType:
                type: string
                enum:
                  - BUSINESS_LICENSE
                  - CERTIFICATION
                  - FARM_PHOTO
                  - OTHER
              documentName:
                type: string
              file:
                type: string
                format: binary
    responses:
      201:
        description: Document uploaded

  get:
    summary: List uploaded documents
    tags: [Producers]
    security:
      - bearerAuth: []
    responses:
      200:
        description: Document list

/producers/me/documents/{id}:
  delete:
    summary: Delete document
    tags: [Producers]
    security:
      - bearerAuth: []
    parameters:
      - name: id
        in: path
        required: true
        schema:
          type: string
    responses:
      200:
        description: Document deleted

# Similar endpoints for Manufacturers, Distributors, Retailers
```

### 2.9 Standardize Password Change Endpoint

Currently inconsistent:
- Producers: `PATCH /producers/me/password` with `currentPassword` + `newPassword`
- Manufacturers: `PATCH /manufacturers/me/password` with `oldPassword` + `newPassword`
- Distributors: `PUT /distributors/me/password` with just `password`
- Retailers: `PUT /retailers/me/password` with just `password`
- Consumers: `PATCH /consumers/me/password` with `currentPassword` + `newPassword`

**Standardize to:**
```yaml
# All entities should use:
PATCH /{entity}/me/password
  requestBody:
    content:
      application/json:
        schema:
          type: object
          required:
            - currentPassword
            - newPassword
          properties:
            currentPassword:
              type: string
              format: password
            newPassword:
              type: string
              format: password
```

- [ ] Update distributor password endpoint
- [ ] Update retailer password endpoint
- [ ] Update manufacturer to use `currentPassword` instead of `oldPassword`

---

## Phase 3: Backend Route Implementation

### 3.1 Remove Legacy Product CRUD Routes

#### Files to modify/remove:
- [ ] `src/modules/producer/producer.routes.ts` - Remove product routes
- [ ] `src/modules/producer/producer.controller.ts` - Remove product methods
- [ ] `src/modules/producer/producer.service.ts` - Remove product service methods
- [ ] `src/modules/manufacturer/manufacturer.routes.ts` - Remove product routes
- [ ] `src/modules/manufacturer/manufacturer.controller.ts` - Remove product methods
- [ ] `src/modules/manufacturer/manufacturer.service.ts` - Remove product service methods

**Alternative approach:** Mark as deprecated and throw error with message:
```typescript
// deprecated-product.middleware.ts
export const deprecatedProductRoute = (req, res) => {
  res.status(410).json({
    success: false,
    error: 'This endpoint has been deprecated. Please use production batch endpoints instead.',
    migration: {
      oldRoute: req.originalUrl,
      newRoute: '/manufacturers/me/production-batches'
    }
  });
};
```

### 3.2 Update Profile Routes (Simplify Validation)

#### Files to modify:
- [ ] `src/modules/producer/schemas/profile.schema.ts`
- [ ] `src/modules/manufacturer/schemas/profile.schema.ts`
- [ ] `src/modules/distributor/schemas/profile.schema.ts`
- [ ] `src/modules/retailer/schemas/profile.schema.ts`

Remove validation for:
- Document URL fields
- Certification arrays
- Photo arrays
- Metadata fields like capacity, fleet size, etc.

Keep validation for:
- Business name
- Registration numbers
- Address fields
- Contact information

### 3.3 Create Receipt Confirmation Module

#### New files to create:
```
src/modules/receipt/
├── receipt.routes.ts
├── receipt.controller.ts
├── receipt.service.ts
└── schemas/
    └── receipt.schema.ts
```

#### Implementation tasks:
- [ ] Create `ReceiptService.confirmManufacturerReceipt()`
- [ ] Create `ReceiptService.confirmDistributorReceipt()`
- [ ] Create `ReceiptService.confirmRetailerReceipt()`
- [ ] Add validation schemas for receipt confirmation
- [ ] Create chain event when receipt is confirmed
- [ ] Update inventory when receipt is confirmed
- [ ] Link receipt to shipment

### 3.4 Create Inventory Management Module

#### New files to create:
```
src/modules/inventory/
├── inventory.routes.ts
├── inventory.controller.ts
├── inventory.service.ts
└── schemas/
    └── inventory.schema.ts
```

#### Implementation tasks:
- [ ] Create `InventoryService.listInventory()`
- [ ] Create `InventoryService.moveInventory()`
- [ ] Create `InventoryService.adjustInventory()`
- [ ] Create `InventoryMovement` tracking
- [ ] Add validation for inventory operations
- [ ] Log chain events for inventory movements
- [ ] Enforce quantity constraints

### 3.5 Enhance Production Batch Module

#### Files to modify:
- [ ] `src/modules/manufacturer/production-batch.service.ts`
- [ ] `src/modules/manufacturer/production-batch.controller.ts`
- [ ] `src/modules/manufacturer/production-batch.routes.ts`

#### Implementation tasks:
- [ ] Add `POST /production-batches/{id}/inputs` endpoint
- [ ] Add `GET /production-batches/{id}/inputs` endpoint
- [ ] Validate raw material lot availability
- [ ] Update inventory when inputs are used
- [ ] Create chain event for input usage
- [ ] Enforce traceability (all inputs must have valid traceIds)

### 3.6 Enhance Trace Module (Add Lineage)

#### Files to modify:
- [ ] `src/modules/trace/trace.service.ts`
- [ ] `src/modules/trace/trace.controller.ts`
- [ ] `src/modules/trace/trace.routes.ts`

#### Implementation tasks:
- [ ] Create `TraceService.getLineage(traceId)`
- [ ] Query production batch inputs
- [ ] Query raw material lots
- [ ] Query all shipments in chain
- [ ] Query all chain events
- [ ] Build complete lineage tree
- [ ] Return formatted lineage response

### 3.7 Create Shipment Tracking Module

#### Files to modify:
- [ ] `src/modules/distributor/shipment.service.ts`
- [ ] `src/modules/distributor/shipment.controller.ts`
- [ ] `src/modules/distributor/shipment.routes.ts`

#### Implementation tasks:
- [ ] Create `ShipmentService.logEvent(shipmentId, event)`
- [ ] Create `ShipmentService.getEvents(shipmentId)`
- [ ] Validate event types
- [ ] Create chain events for shipment tracking
- [ ] Link events to shipment items (traceIds)
- [ ] Update shipment status based on events

### 3.8 Create QR Management Module

#### New files to create:
```
src/modules/qr/
├── qr.routes.ts
├── qr.controller.ts
├── qr.service.ts
└── utils/
    ├── qr-generator.ts
    └── qr-signature.ts
```

#### Implementation tasks:
- [ ] Create `QRService.generate(traceId)`
- [ ] Create `QRService.rotate(traceId)`
- [ ] Create `QRService.validate(traceId, signature)`
- [ ] Implement HMAC signature for QR codes
- [ ] Store signature version in database
- [ ] Generate PNG/SVG QR codes
- [ ] Add expiry/rotation logic

### 3.9 Create Document Upload Module

#### New files to create:
```
src/modules/document/
├── document.routes.ts
├── document.controller.ts
├── document.service.ts
└── schemas/
    └── document.schema.ts
```

#### Implementation tasks:
- [ ] Create `DocumentService.upload()`
- [ ] Create `DocumentService.list()`
- [ ] Create `DocumentService.delete()`
- [ ] Integrate with file storage (S3/local)
- [ ] Validate file types (PDF, JPEG, PNG)
- [ ] Store document metadata in database
- [ ] Link documents to verification workflow

### 3.10 Standardize Password Change Implementation

#### Files to modify:
- [ ] `src/modules/distributor/distributor.controller.ts`
- [ ] `src/modules/retailer/retailer.controller.ts`
- [ ] `src/modules/manufacturer/manufacturer.controller.ts`

#### Implementation tasks:
- [ ] Update all password change endpoints to use same schema
- [ ] Validate `currentPassword` before allowing change
- [ ] Use consistent request body shape
- [ ] Return same response format
- [ ] Update validation schemas

---

## Phase 4: Testing

### 4.1 Unit Tests

- [ ] Test profile validation (simplified schema)
- [ ] Test receipt confirmation logic
- [ ] Test inventory movement calculations
- [ ] Test lineage query logic
- [ ] Test QR signature generation
- [ ] Test shipment event tracking

### 4.2 Integration Tests

- [ ] Test end-to-end flow: Raw lot → Production batch → Shipment → Receipt
- [ ] Test inventory updates during shipment/receipt
- [ ] Test chain event creation at each step
- [ ] Test lineage retrieval with multiple raw material inputs
- [ ] Test QR validation with rotated signatures

### 4.3 API Tests

Update `API_EXAMPLES.http` or create new test file:
- [ ] Test receipt confirmation endpoints
- [ ] Test inventory endpoints
- [ ] Test lineage endpoints
- [ ] Test shipment event endpoints
- [ ] Test QR management endpoints
- [ ] Test document upload endpoints

---

## Phase 5: Migration

### 5.1 Data Migration Scripts

Create migration scripts in `src/scripts/`:

#### migrate-documents.ts
```typescript
// Move existing document URLs from profiles to VerificationDocument table
```

- [ ] Create migration script
- [ ] Test on development database
- [ ] Run on staging
- [ ] Run on production

#### migrate-product-to-batch.ts
```typescript
// Migrate existing Product records to ProductionBatch if needed
```

- [ ] Analyze existing product data
- [ ] Create migration script if products exist
- [ ] Test migration
- [ ] Document product → batch mapping

### 5.2 Backward Compatibility

- [ ] Add deprecated route handlers with migration messages
- [ ] Keep `/scan/{uniqueProductId}` working but add deprecation warning
- [ ] Log usage of deprecated endpoints for monitoring
- [ ] Plan deprecation timeline (e.g., 3 months notice)

---

## Phase 6: Documentation

### 6.1 API Documentation

- [ ] Update `OPENAPI_SPEC_SUMMARY.md`
- [ ] Update `API_EXAMPLES.http`
- [ ] Create migration guide for API consumers
- [ ] Document new endpoints with examples

### 6.2 Developer Documentation

- [ ] Update `PROJECT_SUMMARY.txt` with new architecture
- [ ] Document standard event types
- [ ] Document traceId flow
- [ ] Document QR signature scheme
- [ ] Create lineage query examples

### 6.3 User Documentation

- [ ] Create flow diagrams for new system
- [ ] Document producer workflow
- [ ] Document manufacturer workflow
- [ ] Document distributor workflow
- [ ] Document retailer workflow
- [ ] Document consumer scan workflow

---

## Phase 7: Deployment

### 7.1 Pre-deployment Checklist

- [ ] All tests passing
- [ ] Database migrations tested
- [ ] Backward compatibility verified
- [ ] API documentation complete
- [ ] Migration scripts ready

### 7.2 Deployment Steps

1. [ ] Deploy database migrations
2. [ ] Run data migration scripts
3. [ ] Deploy backend code
4. [ ] Verify deprecated endpoints return proper messages
5. [ ] Monitor logs for errors
6. [ ] Test critical flows end-to-end

### 7.3 Post-deployment

- [ ] Monitor API usage
- [ ] Track deprecated endpoint usage
- [ ] Gather feedback from users
- [ ] Plan full removal of deprecated endpoints

---

## Summary: Priority Order

### Immediate (Week 1-2)
1. ✅ Simplify profile schemas (Prisma + OpenAPI)
2. ✅ Remove/deprecate legacy product CRUD routes
3. ✅ Create receipt confirmation module
4. ✅ Add inventory management basics

### Short-term (Week 3-4)
5. ✅ Add lineage endpoints
6. ✅ Add shipment tracking events
7. ✅ Enhance trace module
8. ✅ Add QR management

### Medium-term (Week 5-6)
9. ✅ Create document upload module
10. ✅ Standardize password endpoints
11. ✅ Write comprehensive tests
12. ✅ Update documentation

### Long-term (Week 7+)
13. ✅ Data migration
14. ✅ Deployment
15. ✅ Monitor and iterate

---

## Key Principles

1. **Single Source of Truth:** `traceId` is the canonical identifier
2. **Chain Flow:** RawMaterialLot → ProductionBatch → Shipment → Inventory → Trace
3. **Event-Driven:** Every state change creates a ChainEvent
4. **Minimal Profiles:** Business entity profiles are lean, documents are separate
5. **Explicit Receipts:** Every handoff requires explicit confirmation
6. **Inventory Tracking:** Stock location and quantity are always known
7. **Full Lineage:** Complete trace from raw materials to consumer

---

## Notes

- This refactoring can be done incrementally without breaking existing functionality
- Priority is on reducing profile complexity and adding chain-specific features
- Legacy product CRUD can be deprecated gradually
- Focus on traceability flow, not catalog management
