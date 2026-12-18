export const slug = "label-provider"
export const name = "Label Provider"
export const direction = [
  "Partenaire → Shippingbo",
  "Partner → Shippingbo"
]
export const authGuide = "Implement-partnership"
export const authLabel = "Partnership"
export const headers = "X-API-VERSION: 1\nX-API-APP-ID: <app_id>\nX-API-ACCESS-TOKEN: <access_token>"
export const guides = [
  [
    "Implement-partnership",
    "Mettre en place un partenariat",
    "Implement a partnership"
  ]
]
export const titles = {
  "Confirm partnership": "Confirmer le partenariat",
  "Propagate offers to clients": "Diffuser les offres aux clients",
  "Get list of all subscribers": "Lister les abonnés",
  "Get list of subscribers for a label offer": "Lister les abonnés à une offre",
  "Revoke partnership": "Révoquer un partenariat",
  "Get list of all your provided clients": "Lister les clients",
  "Create a new provided client": "Créer un client",
  "Get provided client": "Consulter un client"
}

export const fallback = {"/partnership/success":"Confirm partnership"}

export const groups = [
  [
    "Partenariats",
    "Partnerships",
    [
      "/partnership/success",
      "/partnership_requests/{id}/revoke"
    ]
  ],
  [
    "Offres et abonnés",
    "Offers and subscribers",
    [
      "/label_offers/propagate_to_client",
      "/label_offers/all_subscribers",
      "/label_offers/{id}/subscribers"
    ]
  ],
  [
    "Clients",
    "Clients",
    [
      "/provided_clients",
      "/provided_clients/{id}"
    ]
  ]
]
