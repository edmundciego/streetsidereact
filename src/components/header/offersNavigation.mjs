const MODULE_TYPES = new Set([
  "food",
  "grocery",
  "pharmacy",
  "ecommerce",
  "shop",
  "service",
]);

export function getOffersTarget(
  queryModule,
  selectedModule,
  currentModuleType
) {
  const moduleIdentifier =
    (typeof queryModule === "string" && queryModule) ||
    selectedModule?.slug ||
    selectedModule?.id ||
    currentModuleType ||
    "food";

  // A module type in the URL is authoritative, even while persisted state is
  // catching up. Slugs and IDs use the selected module's type instead.
  const moduleType = MODULE_TYPES.has(queryModule)
    ? queryModule
    : currentModuleType;
  const section = moduleType === "service" ? "available-now" : "offers";
  return `/home/${section}?module=${encodeURIComponent(String(moduleIdentifier))}`;
}
