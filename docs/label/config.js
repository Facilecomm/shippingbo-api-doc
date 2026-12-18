export const slug = "label"
export const name = "Label API"
export const direction = [
  "Shippingbo → Transporteur",
  "Shippingbo → Carrier"
]
export const authGuide = "Implement-authentication"
export const authLabel = "HMAC-SHA256"
export const headers = "Authorization: X-Shippingbo-Hmac-SHA256 <signature>"
export const guides = [
  ['What-is-the-Label-API', 'Qu’est-ce que la Label API ?', 'What is the Label API?'],
  ['Application-setup', 'Configurer l’application', 'Application setup'],
  ['Accept-connections', 'Accepter les connexions', 'Accepting connections'],
  ['Implement-authentication', 'Authentifier les requêtes', 'Request authentication'],
  ['Label-request', 'Traiter une demande', 'Label request'],
  ['Status-description', 'Statuts de suivi', 'Tracking statuses']
]
export const titles = {
  'Generate labels for packages in a shipment.': 'Générez une étiquette pour chaque colis de l’expédition.',
  'Generates a shipment request for packages waiting to be shipped.': 'Créez une demande pour les colis en attente d’expédition.',
  'Update tracking information for parcels shipped with SBO Label API.': 'Mettez à jour le suivi des colis expédiés via la Label API.',
  'Generate labels': 'Générer des étiquettes',
  'Generate return labels': 'Générer des étiquettes de retour',
  'Generate shipment requests': 'Générer des demandes d’expédition',
  'Push tracking information': 'Transmettre le suivi'
}
const returnDescription = `Vous pouvez traiter les retours avec la même implémentation que les [étiquettes aller](#post/generate-labels).

- Un même \`consignment_id\` peut apparaître à l’aller et au retour.
- La demande ne contient ni prix d’expédition, ni \`relay_ref\`, ni valeur unitaire ou taux de taxe des articles.
- Le tableau \`parcels_info\` contient un seul colis, sans \`tracking_id\`. Shippingbo ne gère pas le suivi des retours.
- Dans la réponse, \`tracking_url\` est facultatif et ignoré.`
export const overrides = {
  '/tracking/{tracking_id}': {
    direction: ['Transporteur → Shippingbo','Carrier → Shippingbo'],
    headers: 'X-API-ACCESS-TOKEN: <access_token>\nX-API-APP-ID: <app_id>',
    authGuide: 'Accept-connections',
    authLabel: 'OAuth'
  },
  '/generate-return-labels': {
    frenchDescription: returnDescription,
    note: [
      'Le contrat fourni référence LabelRequest et LabelResponse pour les deux sens. Vérifiez les différences décrites ci-dessus.',
      'The supplied contract references LabelRequest and LabelResponse for both directions. Check the differences above.'
    ]
  }
}

export const groups = [
  [
    "Étiquettes",
    "Labels",
    [
      "/generate-labels",
      "/generate-return-labels"
    ]
  ],
  [
    "Expéditions",
    "Shipments",
    [
      "/shipment-request",
      "/tracking/{tracking_id}"
    ]
  ]
]
