# Updates for the Aurora Promotions Dashboard (aurorapromotions/dashboard)

Two ready-to-apply changes for https://aurorapromotions.github.io/dashboard/. Apply them **in this order**:

1. **`projects-and-branding.patch`**: upgrades the **Projects** page with the Aurora team tracker
   features (Overview, My tasks with progress sliders and ✓ Done, Board with a Blocked column,
   project cards, Team view) and adds Aurora Promotions branding (AP logo, white + lavender).
   Same Firestore data and security rules as before.
2. **`price-calculator.patch`**: adds the **Price Calculator** tool at `price-calculator/` for
   every active team member (no access setting needed). Net costs in, selling price out: 40% margin
   on unit and run charges, 20% on setup and other fixed costs, shipping at cost. Saves nothing.

No Firebase or security-rule changes are needed for either.

## Applying them

In a clone of `aurorapromotions/dashboard` (on `main`):

```
git am projects-and-branding.patch price-calculator.patch
git push
```

GitHub Pages republishes the dashboard in about a minute.
