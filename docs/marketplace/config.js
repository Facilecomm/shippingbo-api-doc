export const slug = "marketplace"
export const name = "Marketplace Partner"
export const direction = [
  "Shippingbo → Marketplace",
  "Shippingbo → Marketplace"
]
export const authGuide = "What-is-a-Shippingbo-connector"
export const authLabel = "HTTP Basic"
export const headers = "Authorization: Basic <base64_credentials>"
export const guides = [
  [
    "What-is-a-Shippingbo-connector",
    "Qu’est-ce qu’un connecteur partenaire Shippingbo ?",
    "What is a Shippingbo Partner Connector ?",
    "Connecter une marketplace Connect a marketplace"
  ],
  [
    "Understand-prices-fields",
    "Comprendre les prix",
    "Understanding prices"
  ]
]
export const titles = {
  "Get Orders": "Lister les commandes",
  "Get an Order": "Consulter une commande",
  "Ship an Order": "Expédier une commande",
  "Update Stock": "Mettre à jour le stock",
  "Create webhook": "Créer un webhook"
}

export const groups = [
  [
    "Commandes",
    "Orders",
    [
      "/orders",
      "/orders/{OrderSourceRef}",
      "/ship_order/{OrderSourceRef}"
    ]
  ],
  [
    "Stocks",
    "Inventory",
    [
      "/update_stock"
    ]
  ],
  [
    "Webhooks",
    "Webhooks",
    [
      "/webhooks"
    ]
  ]
]
