# Refactoring Quick Reference Guide

This document maps the original refactoring document sections to the implementation checklist.

## Document Section → Checklist Phase Mapping

| Original Section | Checklist Phase | Status |
|-----------------|----------------|--------|
| **1) What should stay** | Throughout all phases | ✓ Preserved |
| **2) What should be removed** | Phase 2.2, Phase 3.1 | 🔄 To implement |
| **3) What should be added** | Phases 2.3-2.8, 3.3-3.9 | 🔄 To implement |
| **4) Profile simplification** | Phase 1.1, Phase 2.1, Phase 3.2 | 🔄 To implement |
| **5) Schema cleanup** | Phase 1 (all sections) | 🔄 To implement |
| **6) API-by-API change list** | Phase 2 (all sections) | 🔄 To implement |
| **7) Recommended final flow** | Documented in Key Principles | ✓ Documented |
| **8) OpenAPI structure** | Phase 2 (all sections) | 🔄 To implement |
| **9) Final recommendation** | Throughout all phases | ✓ Guiding principle |

---

## Quick Action Items by Priority

### 🔴 High Priority (Start Immediately)

1. **Simplify Profile Schemas**
   - Checklist: Phase 1.1, Phase 2.1, Phase 3.2
   - Impact: Reduces API complexity immediately
   - Files: `prisma/schema.prisma`, `openapi.yaml`, profile validation schemas

2. **Remove Legacy Product CRUD**
   - Checklist: Phase 2.2, Phase 3.1
   - Impact: Eliminates confusion about canonical flow
   - Files: Manufacturer/Producer route files

3. **Add Receipt Confirmation**
   - Checklist: Phase 1.2, Phase 2.3, Phase 3.3
   - Impact: Core traceability requirement
   - Files: New receipt module

### 🟡 Medium Priority (Week 2-3)

4. **Add Inventory Management**
   - Checklist: Phase 1.4, Phase 2.4, Phase 3.4
   - Impact: Essential for stock tracking
   - Files: New inventory module

5. **Add Lineage APIs**
   - Checklist: Phase 2.5, Phase 3.5, Phase 3.6
   - Impact: Key traceability feature
   - Files: Trace module enhancement

6. **Add Shipment Tracking**
   - Checklist: Phase 1.3, Phase 2.6, Phase 3.7
   - Impact: Real-time visibility
   - Files: Shipment module enhancement

### 🟢 Lower Priority (Week 4+)

7. **QR Management**
   - Checklist: Phase 2.7, Phase 3.8
   - Impact: Security and validation
   - Files: New QR module

8. **Document Upload**
   - Checklist: Phase 2.8, Phase 3.9
   - Impact: Separates documents from profiles
   - Files: New document module

9. **Standardize Password Endpoints**
   - Checklist: Phase 2.9, Phase 3.10
   - Impact: Consistency improvement
   - Files: Auth controllers

---

## File Change Matrix

### Files to Modify

| File | Phase | Change Type | Priority |
|------|-------|-------------|----------|
| `prisma/schema.prisma` | 1.1-1.4 | Schema changes | 🔴 High |
| `openapi.yaml` | 2.1-2.9 | API contract | 🔴 High |
| `producer.routes.ts` | 3.1 | Remove routes | 🔴 High |
| `manufacturer.routes.ts` | 3.1, 3.5 | Remove + enhance | 🔴 High |
| `profile.schema.ts` (all entities) | 3.2 | Simplify validation | 🔴 High |
| `trace.service.ts` | 3.6 | Add lineage | 🟡 Medium |
| `shipment.service.ts` | 3.7 | Add tracking | 🟡 Medium |
| `*password endpoints` | 3.10 | Standardize | 🟢 Low |

### Files to Create

| File/Module | Phase | Purpose | Priority |
|-------------|-------|---------|----------|
| `receipt/` module | 3.3 | Receipt confirmation | 🔴 High |
| `inventory/` module | 3.4 | Inventory management | 🟡 Medium |
| `qr/` module | 3.8 | QR code management | 🟢 Low |
| `document/` module | 3.9 | Document upload | 🟢 Low |
| `VerificationDocument` model | 1.1 | Store documents | 🔴 High |
| `ReceiptConfirmation` model | 1.2 | Track receipts | 🔴 High |
| `InventoryMovement` model | 1.4 | Audit inventory | 🟡 Medium |

---

## API Changes Summary

### Routes to Remove/Deprecate

```
❌ POST /producers/me/products
❌ GET /producers/me/products
❌ POST /manufacturers/me/products
❌ GET /manufacturers/me/products
❌ GET /manufacturers/me/products/{id}
❌ PATCH /manufacturers/me/products/{id}
❌ DELETE /manufacturers/me/products/{id}
❌ GET /manufacturers/me/products/{id}/qr
❌ GET /manufacturers/me/products/{id}/timeline
```

**Note:** Consider deprecation with 410 Gone instead of hard removal for backward compatibility.

### Routes to Add

```
✅ POST /manufacturers/me/receipts/{receiptId}/confirm
✅ POST /distributors/me/receipts/{shipmentId}/confirm
✅ POST /retailers/me/receipts/{shipmentId}/confirm

✅ GET /manufacturers/me/inventory
✅ POST /manufacturers/me/inventory/move
✅ POST /manufacturers/me/inventory/adjust
   (Similar for distributors and retailers)

✅ POST /manufacturers/me/production-batches/{id}/inputs
✅ GET /manufacturers/me/production-batches/{id}/inputs
✅ GET /trace/{traceId}/lineage

✅ POST /distributors/me/shipments/{id}/events
✅ GET /shipments/{id}/events

✅ GET /trace/{traceId}/qr
✅ POST /trace/{traceId}/rotate-qr
✅ POST /trace/{traceId}/validate

✅ POST /producers/me/documents
✅ GET /producers/me/documents
✅ DELETE /producers/me/documents/{id}
   (Similar for other entities)
```

### Routes to Keep (No Changes)

```
✓ All authentication routes
✓ /producers/me/profile (simplified payload)
✓ /producers/me/raw-material-lots
✓ /manufacturers/me/production-batches
✓ /manufacturers/me/shipments
✓ /distributors/me/warehouses
✓ /distributors/me/vehicles
✓ /distributors/me/shipments
✓ /retailers/me/stores
✓ /retailers/me/stores/{id}/stock
✓ /consumers/me/scans
✓ /admin/* (all admin routes)
✓ /events
✓ /events/trace/{traceId}
✓ /trace/{traceId}
✓ /scan/{uniqueProductId} (keep for backward compatibility, add deprecation notice)
```

---

## Schema Changes Summary

### Fields to Remove from Profiles

#### ProducerProfile
```diff
- businessLicenseUrl
- certificationUrls
- farmPhotosUrls
- totalAcres (optional: keep as metadata)
- primaryCrops (optional: keep as metadata)
- certifications
```

#### ManufacturerProfile
```diff
- businessLicenseUrl
- certificationUrls
- facilityPhotosUrls
- productCategories
- certifications
- annualCapacity
```

#### DistributorProfile
```diff
- businessLicenseUrl
- certificationUrls
- fleetSize
- coldChainCapable (optional: keep)
- coverageStates
```

#### RetailerProfile
```diff
- businessLicenseUrl
- certificationUrls
- totalOutlets
```

### Models to Add

1. **VerificationDocument**
   - Stores all business documents separately
   - Links to any entity type via `entityType` + `entityId`
   - Supports verification workflow

2. **ReceiptConfirmation**
   - Explicit receipt confirmation records
   - Links to shipments
   - Tracks condition and quantity received

3. **InventoryMovement** (optional but recommended)
   - Audit trail for inventory changes
   - Tracks movement reasons
   - Links to inventory items

---

## Testing Strategy

### Phase-by-Phase Testing

| Phase | Test Type | Focus Area |
|-------|-----------|------------|
| Phase 1 | Schema validation | Prisma migrations work correctly |
| Phase 2 | Contract testing | OpenAPI spec is valid |
| Phase 3 | Unit + Integration | New endpoints work as expected |
| Phase 4 | Dedicated testing | End-to-end flows |
| Phase 5 | Data migration | Existing data preserved |
| Phase 6 | Documentation | Examples are accurate |
| Phase 7 | Smoke testing | Production readiness |

### Critical Test Scenarios

1. **Complete Trace Flow**
   ```
   Raw Material Lot → Production Batch → Shipment → Receipt → Inventory → Consumer Scan
   ```

2. **Lineage Retrieval**
   ```
   Given: A production batch with 3 raw material inputs
   When: Consumer scans final product
   Then: Can see all 3 raw material lots and their origins
   ```

3. **Receipt Confirmation**
   ```
   Given: A shipment in transit
   When: Receiver confirms receipt with condition and quantity
   Then: Inventory is updated, chain event is created
   ```

4. **Inventory Movement**
   ```
   Given: Items in warehouse A
   When: Move to warehouse B
   Then: Inventory records updated, movement logged
   ```

---

## Migration Path

### Safe Migration Strategy

1. **Add New Features First**
   - Add new models (VerificationDocument, ReceiptConfirmation)
   - Add new endpoints (receipts, inventory, lineage)
   - Test new features in isolation

2. **Deprecate Old Features**
   - Mark product CRUD endpoints as deprecated (410 Gone)
   - Add migration guidance in error messages
   - Log usage for monitoring

3. **Migrate Data**
   - Move documents from profiles to VerificationDocument
   - Migrate existing Product records if needed
   - Validate data integrity

4. **Remove Old Features**
   - After deprecation period (3-6 months)
   - Only if usage drops to zero
   - Maintain backward compatibility for critical paths

---

## Key Decisions & Trade-offs

### Decision 1: Deprecate vs Remove Product CRUD
- **Recommendation:** Deprecate with 410 Gone
- **Reason:** Safer for existing clients
- **Timeline:** 3 months deprecation, then remove

### Decision 2: Keep or Remove Metadata Fields
- **Fields in question:** `totalAcres`, `primaryCrops`, `fleetSize`, etc.
- **Recommendation:** Remove from required fields, optionally keep as JSON metadata
- **Reason:** Reduces complexity while allowing flexibility

### Decision 3: Document Storage Location
- **Options:** Database URLs vs S3 vs local filesystem
- **Recommendation:** S3 for production, local for dev
- **Implementation:** Abstract behind DocumentService

### Decision 4: QR Signature Scheme
- **Options:** JWT vs HMAC vs signed URLs
- **Recommendation:** HMAC with rotating secrets
- **Reason:** Simpler, no expiry issues, can rotate

### Decision 5: Inventory as First-Class Resource
- **Recommendation:** Yes, with dedicated endpoints
- **Reason:** Critical for supply chain visibility
- **Impact:** New module, new models

---

## Success Metrics

Track these metrics to measure refactoring success:

1. **API Simplicity**
   - Profile payload size reduced by 40%+
   - Number of product-related endpoints reduced from 9 to 0
   - Password endpoints standardized across all entities

2. **Traceability Completeness**
   - 100% of batches have raw material lineage
   - All shipments have receipt confirmations
   - All inventory movements are tracked

3. **Developer Experience**
   - OpenAPI spec is valid and clear
   - API examples are comprehensive
   - Documentation is up-to-date

4. **System Performance**
   - Lineage queries complete in <500ms
   - QR generation in <200ms
   - Receipt confirmation in <100ms

---

## Next Steps

1. **Review this checklist with the team**
2. **Prioritize phases based on business needs**
3. **Set up development environment for testing**
4. **Create feature branch for refactoring**
5. **Start with Phase 1 (Schema changes)**
6. **Iterate through phases incrementally**
7. **Deploy to staging after each phase**
8. **Production deployment after Phase 7**

---

## Resources

- Full checklist: `REFACTORING_CHECKLIST.md`
- Current schema: `prisma/schema.prisma`
- Current API spec: `openapi.yaml`
- Project summary: `PROJECT_SUMMARY.txt`
- Testing guide: `TESTING_GUIDE.txt`

---

## Questions & Support

If you have questions about any phase or need clarification on implementation details, refer to:

1. The detailed checklist in `REFACTORING_CHECKLIST.md`
2. Your original refactoring document (this was the source)
3. Existing code examples in the project
4. Prisma documentation for schema changes
5. OpenAPI 3.0 spec for API design

**Remember:** This refactoring is incremental. You can pause between phases and deploy working code at any time.
