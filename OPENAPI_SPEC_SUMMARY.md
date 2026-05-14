# Smart Traceability System - OpenAPI Specification Summary

## Overview
The OpenAPI 3.0.3 specification file (`openapi.yaml`) documents all implemented APIs in the Smart Traceability System backend.

## File Location
- **Path**: `backend/openapi.yaml`
- **Format**: OpenAPI 3.0.3 (YAML)
- **Base URL**: `http://localhost:3000/api/v1`

## API Coverage

### General
- `GET /health` - Health check endpoint

### Authentication Endpoints (All entities)
All entities (Producers, Manufacturers, Distributors, Retailers, Consumers, Admin) have:
- `POST /register` - Register new account
- `POST /login` - Login (returns JWT tokens)
- `POST /refresh` - Refresh access token
- `POST /logout` - Logout (invalidate tokens)

### Producers (`/producers`)
- Profile Management
  - `POST /me/profile` - Create profile
  - `GET /me/profile` - Get profile
  - `PATCH /me/profile` - Update profile
- Raw Materials
  - `POST /me/raw-material-lots` - Create lot
  - `GET /me/raw-material-lots` - List lots
  - `GET /me/raw-material-lots/{id}` - Get lot detail
  - `PATCH /me/raw-material-lots/{id}` - Update lot
  - `DELETE /me/raw-material-lots/{id}` - Delete lot
- Products
  - `POST /me/products` - Create product
  - `GET /me/products` - List products
- Account
  - `GET /me` - Get account
  - `PATCH /me/password` - Change password

### Manufacturers (`/manufacturers`)
- Profile Management
  - `POST /me/profile` - Create profile
  - `GET /me/profile` - Get profile
  - `PATCH /me/profile` - Update profile
- Products
  - `POST /me/products` - Create product
  - `GET /me/products` - List products
  - `GET /me/products/{id}` - Get product detail
  - `PATCH /me/products/{id}` - Update product
  - `DELETE /me/products/{id}` - Delete product
  - `GET /me/products/{id}/qr` - Get QR code
  - `GET /me/products/{id}/timeline` - Get product timeline
- Supply Chain
  - `POST /me/receipts` - Receive raw materials
  - `POST /me/production-batches` - Create production batch
  - `GET /me/production-batches` - List batches
  - `GET /me/production-batches/{id}` - Get batch detail
  - `POST /me/production-batches/{id}/generate-qr` - Generate QR for batch
  - `POST /me/shipments` - Create shipment
  - `POST /me/shipments/{id}/dispatch` - Dispatch shipment
- Account
  - `GET /me` - Get account
  - `PATCH /me/password` - Change password

### Distributors (`/distributors`)
- Profile Management
  - `POST /me/profile` - Create profile
  - `PUT /me/profile` - Update profile
  - `GET /me/profile` - Get profile
- Warehouse Management
  - `GET /me/warehouses` - List warehouses
  - `POST /me/warehouses` - Create warehouse
  - `GET /me/warehouses/{id}` - Get warehouse detail
  - `PUT /me/warehouses/{id}` - Update warehouse
  - `DELETE /me/warehouses/{id}` - Delete warehouse
  - `POST /me/warehouses/{id}/conditions` - Log storage condition
  - `GET /me/warehouses/{id}/conditions` - Get storage conditions
- Vehicle Management
  - `POST /me/vehicles` - Create vehicle
  - `GET /me/vehicles` - List vehicles
- Shipment Management
  - `POST /me/shipments` - Create shipment
  - `GET /me/shipments` - List shipments
  - `POST /me/shipments/{id}/dispatch` - Dispatch shipment
  - `POST /me/shipments/{id}/receive` - Receive shipment
- Account
  - `GET /me` - Get account
  - `PUT /me/password` - Change password

### Retailers (`/retailers`)
- Profile Management
  - `POST /me/profile` - Create profile
  - `PUT /me/profile` - Update profile
  - `GET /me/profile` - Get profile
- Store Management
  - `GET /me/stores` - List stores
  - `POST /me/stores` - Create store
  - `GET /me/stores/{id}` - Get store detail
  - `PUT /me/stores/{id}` - Update store
  - `DELETE /me/stores/{id}` - Delete store
- Operations
  - `POST /me/receipts` - Receive shipments
  - `POST /me/stores/{id}/stock` - Shelf stock at store
- Account
  - `GET /me` - Get account
  - `PUT /me/password` - Change password

### Consumers (`/consumers`)
- Profile Management
  - `POST /me/profile` - Create profile
  - `GET /me/profile` - Get profile
  - `PATCH /me/profile` - Update profile
- History
  - `GET /me/scans` - Get scan history
- Account
  - `GET /me` - Get account
  - `PATCH /me/password` - Change password

### Admin (`/admin`)
- Authentication
  - `POST /login` - Admin login
  - `GET /me` - Get admin account
- Producer Management
  - `GET /producers` - List producers
  - `GET /producers/{id}` - Get producer detail
  - `PATCH /producers/{id}/verify` - Verify producer
- Manufacturer Management
  - `GET /manufacturers` - List manufacturers
  - `GET /manufacturers/{id}` - Get manufacturer detail
  - `PATCH /manufacturers/{id}/verify` - Verify manufacturer
- Distributor Management
  - `GET /distributors` - List distributors
  - `GET /distributors/{id}` - Get distributor detail
  - `PATCH /distributors/{id}/verify` - Verify distributor
- Retailer Management
  - `GET /retailers` - List retailers
  - `GET /retailers/{id}` - Get retailer detail
  - `PATCH /retailers/{id}/verify` - Verify retailer
- Product Management
  - `GET /products` - List all products
  - `PATCH /products/{id}/recall` - Recall product
- Monitoring
  - `GET /scanlogs` - Get scan logs
  - `GET /events` - Get batch events
  - `GET /dashboard` - Get dashboard data

### Batch Events (`/events`)
- `POST /events` - Create batch event
- `GET /events/trace/{traceId}` - Get trace timeline
- `GET /events/{id}` - Get event by ID

### Product Scanning (`/scan`)
- `GET /scan/{uniqueProductId}` - Scan product (public, optional auth)
- `POST /scan/{uniqueProductId}/log` - Log a scan (public, optional auth)

### Trace Retrieval (`/trace`)
- `GET /trace/{traceId}` - Get public trace information

## Security

### Authentication Scheme
- **Type**: HTTP Bearer (JWT)
- **Implementation**: All protected endpoints require a valid JWT token in the `Authorization: Bearer <token>` header

### Protected Routes
All endpoints except the following are protected:
- `GET /health`
- `POST /*/register`
- `POST /*/login`
- `POST /*/refresh`
- `GET /scan/{uniqueProductId}` (optional auth)
- `POST /scan/{uniqueProductId}/log` (optional auth)
- `GET /trace/{traceId}` (public)

## Request/Response Format

### Standard Response Envelope
All API responses follow a standard envelope format:

**Success Response (200, 201):**
```json
{
  "success": true,
  "data": { /* actual response data */ }
}
```

**Error Response (4xx, 5xx):**
```json
{
  "success": false,
  "error": "Error message"
}
```

## Schema Components

The specification includes the following reusable schemas:

### Authentication Schemas
- `AuthRequest` - Email + Password
- `RefreshTokenRequest` - Refresh token
- `LogoutRequest` - Optional refresh token
- `AdminLogin` - Admin credentials

### Entity Registration Schemas
- `BasicRegister` - Generic register (Distributors, Retailers)
- `ManufacturerRegister` - Manufacturer specific

### Profile Schemas
- `ProducerProfileCreate` - Producer business profile
- `ManufacturerProfileCreate` - Manufacturer business profile

### Product & Supply Chain Schemas
- `ProductCreate` - Product creation
- `RawMaterialLotCreate` - Raw material lot
- `ProductionBatchCreate` - Production batch
- `ManufacturerShipmentCreate` - Manufacturer shipment

### Infrastructure Schemas
- `DistributorWarehouseCreate` - Warehouse
- `VehicleCreate` - Transport vehicle
- `ShipmentCreate` - Generic shipment

### Event Schemas
- `BatchEventCreate` - Batch/supply chain event
- `LogScanRequest` - Product scan log

## Notes

1. **Generated From Source Code**: This specification was auto-generated by scanning Express route files and Zod validation schemas in the project.

2. **Validation**: Refer to controller files for exact field validation rules and constraints.

3. **Response Models**: While request schemas are comprehensive, response schemas use generic envelopes. For exact response field details, consult service layer and database models.

4. **Authentication**: All protected endpoints require Bearer token authentication via JWT.

5. **Rate Limiting**: Auth endpoints (`/register`, `/login`) have rate limiting applied in non-test environments (5 requests per 15 minutes).

## Usage

### Testing the API
- Use tools like Postman, Insomnia, or cURL
- Import `openapi.yaml` for auto-generated API documentation and client libraries

### Generating SDKs
OpenAPI code generators (swagger-codegen, openapi-generator) can generate client SDKs for:
- JavaScript/TypeScript
- Python
- Java
- Go
- PHP
- And many others

## Recent Updates

- ✅ Fixed missing `ConsumerRegister` schema reference
- ✅ Added missing requestBodies for distributor/retailer/consumer profile endpoints
- ✅ Added `required: true` to consumer auth endpoints
- ✅ Comprehensive coverage of all 100+ API endpoints
- ✅ Proper security scheme declarations for protected routes
