export const slug = "tms"
export const name = "TMS API"
export const direction = [
  "Votre système → Shippingbo",
  "Your system → Shippingbo"
]
export const authGuide = "test-implementation"
export const authLabel = "TMS"
export const headers = "User-Agent: <application>\nX-API-VERSION: 1\nX-API-APP-ID: <app_id>\nX-API-ACCESS-TOKEN: <access_token>"
export const guides = [
  [
    "test-implementation",
    "Démarrer avec Shippingbo TMS",
    "Get started with Shippingbo TMS"
  ],
  [
    "generate-labels",
    "Générer des étiquettes",
    "Generate labels"
  ],
  [
    "Errors-code",
    "Codes d’erreur",
    "Error codes"
  ]
]
export const titles = {
  "Try your implemention": "Tester l’intégration",
  "Generate labels": "Générer des étiquettes",
  "Generate return labels": "Générer des étiquettes de retour",
  "Mark your shipment as shipped": "Déclarer une expédition",
  "Validate a list of shipments": "Valider des expéditions"
}

export const groups = [
  [
    "Étiquettes",
    "Labels",
    [
      "/labels",
      "/test/labels",
      "/return_labels"
    ]
  ],
  [
    "Expéditions",
    "Shipments",
    [
      "/ship",
      "/validate_shipments"
    ]
  ]
]
