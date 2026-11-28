# Invoice Reconciler Frontend

React + TypeScript + Vite frontend for the Policy-Bound Vendor Invoice Reconciler.

## Quick Start

```bash
cd frontend
npm install
npm run dev
```

Then open http://localhost:3000

## Project Structure

```
frontend/
├── src/
│   ├── components/       # React components
│   │   ├── Layout.tsx    # Main layout with sidebar
│   │   ├── Dashboard.tsx # Overview dashboard
│   │   ├── Invoices.tsx  # Invoice list with filters
│   │   ├── Audit.tsx     # Audit log viewer
│   │   └── Review.tsx    # Human review queue
│   ├── hooks/            # Custom React hooks
│   │   └── useInvoices.ts
│   ├── api/              # API client
│   │   └── client.ts
│   ├── types/            # TypeScript types (matching backend)
│   │   └── index.ts
│   ├── utils/            # Utility functions
│   │   └── formatters.ts
│   ├── tests/            # Test files
│   │   ├── setup.ts
│   │   ├── hooks.test.ts
│   │   ├── components.test.tsx
│   │   └── utils.test.ts
│   ├── App.tsx           # Main app with routing
│   ├── main.tsx          # Entry point
│   ├── index.css         # Global styles
│   └── App.css           # App-specific styles
├── index.html
├── package.json
├── tsconfig.json
├── vite.config.ts
└── vitest.config.ts
```

## Features

### Dashboard
- Key metrics (total, auto-staged, escalated, pending)
- Recent invoices list
- Top rule failures
- Audit trail statistics

### Invoices
- Searchable, filterable, sortable table
- Expandable rows with full reconciliation details
- Pagination
- Status and vendor filters

### Audit Log
- Immutable audit trail viewer
- Filter by decision, autonomy mode
- Expandable rows with full rule check details
- Export capability

### Review Queue
- Human review interface for escalated invoices
- Priority badges based on violation types
- Approve/Reject actions with required notes for rejection
- Recent auto-staged reference

## Testing

```bash
# Run tests once
npm run test

# Watch mode
npm run test:watch

# With UI
npm run test:ui

# Coverage report
npm run test -- --coverage
```

## Backend Integration

The frontend proxies API calls to `http://localhost:8000` via Vite proxy.

Start the backend first:
```bash
cd ..
python3 main.py --server
```

Then start frontend:
```bash
cd frontend
npm run dev
```

## TypeScript Types

Types in `src/types/index.ts` mirror the backend models exactly:
- `Invoice`, `PurchaseOrder`, `VendorPolicy`
- `ReconciliationResult`, `AuditRecord`, `Violation`
- `Decision`, `AutonomyMode`, `PaymentTerms`, `Currency`

## Styling

- Plain CSS with CSS Modules pattern (ComponentName.css)
- Design tokens for colors, spacing
- Responsive breakpoints at 1024px and 768px
- Light theme only (per spec)

## API Client

`src/api/client.ts` uses axios with:
- Request/response interceptors
- Error handling
- Type-safe methods for each endpoint

## Mock Data

When backend is unavailable, hooks fall back to mock data matching the 8 evaluation invoices (INV-01 through INV-08).