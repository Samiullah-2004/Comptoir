import { gql } from '@apollo/client'

export const ORDER_FIELDS = gql`
  fragment OrderFields on Order {
    id
    orderNumber
    trackingToken
    status
    subtotal
    deliveryFee
    tax
    total
    paymentStatus
    paymentMethod
    paidAt
    placedAt
    fulfilment
    contactName
    phone
    address
    area
    notes
    createdAt
    items {
      id
      quantity
      priceAtOrder
      note
      menuItem {
        id
        name
        price
        imageUrl
        available
      }
    }
    statusHistory {
      status
      changedAt
    }
  }
`

export const GET_CATEGORIES = gql`
  query GetCategories {
    categories {
      id
      name
      sortOrder
      menuItems {
        id
        name
        price
        imageUrl
        available
        description
        spiceLevel
        vegetarian
        featured
      }
    }
  }
`

// A singleton with no id, so Apollo keeps it under the query root.
export const GET_STORE_SETTINGS = gql`
  query GetStoreSettings {
    storeSettings {
      acceptingOrders
      closedMessage
      etaMinMinutes
      etaMaxMinutes
      deliveryFee
      taxRate
      cardPaymentsEnabled
    }
  }
`

export const GET_MY_ORDERS = gql`
  query GetMyOrders {
    myOrders {
      ...OrderFields
    }
  }
  ${ORDER_FIELDS}
`

export const TRACK_ORDER = gql`
  query TrackOrder($token: String!) {
    trackOrder(token: $token) {
      ...OrderFields
    }
  }
  ${ORDER_FIELDS}
`

export const GET_ACTIVE_ORDERS = gql`
  query GetActiveOrders {
    activeOrders {
      ...OrderFields
    }
    awaitingPaymentCount
  }
  ${ORDER_FIELDS}
`

export const GET_RECENT_ORDERS = gql`
  query GetRecentOrders($limit: Int) {
    recentOrders(limit: $limit) {
      ...OrderFields
    }
  }
  ${ORDER_FIELDS}
`

export const GET_SALES_SUMMARY = gql`
  query GetSalesSummary($days: Int!) {
    salesSummary(days: $days) {
      current { sales orders averageOrder averagePrepMinutes }
      previous { sales orders averageOrder averagePrepMinutes }
      byHour { hour sales orders }
      byDay { date sales orders }
      topDishes { menuItemId name imageUrl quantity sales }
      unsoldDishes { id name imageUrl }
      cancelledCount
      cancelledValue
    }
  }
`
