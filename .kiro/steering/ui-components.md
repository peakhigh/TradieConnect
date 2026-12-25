---
inclusion: fileMatch
fileMatchPattern: "app/components/**"
---

# UI Component Guidelines

## Common Components (`/app/commonComponents/`)

Reusable components shared across marketplace projects (TradieConnect, BuildOn, Educator, TripsNTrucks). These are borrowed from sibling projects and enhanced.

| Component | Purpose |
|-----------|---------|
| `FileUpload` | Cross-platform file upload with camera, gallery, document picker, progress, and size validation |
| `FileList` | Displays uploaded files with remove button and file size |

## Layout Kit (`/app/components/layout/`)

Build every screen from these so pages share spacing, widths and breakpoints.
Breakpoints come from `useResponsive()` (`app/hooks/useResponsive.ts`):
phone < 640, tablet 640–1023, desktop ≥ 1024, wide ≥ 1360.

| Component | Purpose |
|-----------|---------|
| `Page` | Scrolling, centred page column (max width 1280) with responsive gutters and pull-to-refresh |
| `PageHeader` | Title, subtitle, eyebrow and actions. Hides the big title on phones (the top bar shows it) |
| `Grid` | Responsive columns: `columns={{ phone, tablet, desktop, wide }}` |
| `Card` | White surface; pressable with hover state when `onPress` is set (never put buttons inside a pressable card) |
| `StatTile` | Metric tile: value, label, icon, tone |
| `Badge` | Status/urgency pill; use `statusTone()` / `urgencyTone()` for colours |
| `Section` | Section title with count and optional action |

On desktop, use the extra width: two columns (main + side) or grids, not one
stretched column. On phones, keep a single column and let rows wrap.

## Available Components (`/app/components/UI/`)

| Component | Purpose |
|-----------|---------|
| `SimpleButton` | The app button: `primary`, `secondary`, `outline`, `ghost`, `danger` variants; `leftIcon`; test ID `btn-<title>` |
| `Input` | Text input field |
| `Container` | Legacy screen wrapper (prefer `Page`). Pass `scrollable={false}` when the screen scrolls itself |
| `SearchBar` | Search input with icon |
| `RequestCard` | Customer's service request card |
| `RequestDetailsDrawer` | Full request details overlay |
| `StatusBadge` | Colored status indicator |
| `StatCard` | Legacy metric card (prefer `StatTile`) |
| `EmptyState` | Empty list placeholder |
| `Skeleton` / `SkeletonLoader` | Loading placeholders |
| `DatePicker` | Date selection |
| `ImageViewer` / `PhotoModal` | Image display |
| `ThumbnailImage` | Small image preview |
| `AudioPlayer` | Voice message playback |
| `RadioGroup` | Radio button group |
| `AddressForm` | Address input form |
| `TradeSelector` | Trade type picker |
| `HelpDrawer` | Help/info panel |
| `ProjectLoader` | Full-screen loading state |

Lists grow with a "Show more" button or infinite scroll, not numbered
pagination (it overflows on phones).

## Explorer Components (`/app/components/explorer/`)

| Component | Purpose |
|-----------|---------|
| `ServiceRequestCard` | Request card with intelligence data |
| `DataFilters` | Data-driven filter controls |
| `FilterDrawer` | Explorer-specific filter drawer |
| `IntelligenceFilters` | Market intelligence filter options |

## Rules for New Components

1. Place in `/app/components/UI/` if generic, `/app/components/explorer/` if explorer-specific.
2. Use React Native primitives with `StyleSheet` and the theme tokens (`app/theme/theme.ts`) — no new UI libraries.
3. Must work on iOS, Android, and Web without platform checks.
4. Accept a `style` prop for external customization.
5. Type all props with a dedicated interface.
6. Support both light and dark themes via theme config.
7. Include accessibility props (`accessibilityLabel`, `accessibilityRole`).
8. Keep business logic out — use hooks or services for data fetching.

## Pattern: Loading States

Always show skeleton loaders while data is fetching:

```tsx
if (loading) return <SkeletonLoader count={5} />;
if (error) return <EmptyState message="Something went wrong" />;
if (data.length === 0) return <EmptyState message="No results found" />;
```

## Pattern: Filter Drawer

Filters always slide from the right. Use the Explorer `FilterDrawer` (`app/components/explorer/FilterDrawer.tsx`):

```tsx
<FilterDrawer
  visible={showFilters}
  onClose={() => setShowFilters(false)}
  filters={activeFilters}
  onApply={handleApplyFilters}
/>
```
