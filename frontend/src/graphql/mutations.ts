import { gql } from '@apollo/client'
import { ORDER_FIELDS } from './queries'

export const LOGIN = gql`
  mutation Login($email: String!, $password: String!) {
    login(email: $email, password: $password) {
      token
      user { id name email role }
    }
  }
`

export const REGISTER = gql`
  mutation Register($name: String!, $email: String!, $password: String!) {
    register(name: $name, email: $email, password: $password) {
      token
      user { id name email role }
    }
  }
`

export const PLACE_ORDER = gql`
  mutation PlaceOrder($input: PlaceOrderInput!) {
    placeOrder(input: $input) {
      checkoutUrl
      order { ...OrderFields }
    }
  }
  ${ORDER_FIELDS}
`

export const RETRY_PAYMENT = gql`
  mutation RetryPayment($token: String!) {
    retryPayment(token: $token) { url }
  }
`

export const CONFIRM_PAYMENT = gql`
  mutation ConfirmPayment($token: String!) {
    confirmPayment(token: $token) { ...OrderFields }
  }
  ${ORDER_FIELDS}
`

export const SWITCH_TO_CASH = gql`
  mutation SwitchToCash($token: String!) {
    switchToCash(token: $token) { ...OrderFields }
  }
  ${ORDER_FIELDS}
`

export const CANCEL_MY_ORDER = gql`
  mutation CancelMyOrder($token: String!) {
    cancelMyOrder(token: $token) { ...OrderFields }
  }
  ${ORDER_FIELDS}
`

export const UPDATE_ORDER_STATUS = gql`
  mutation UpdateOrderStatus($orderId: ID!, $status: OrderStatus!, $expectedStatus: OrderStatus) {
    updateOrderStatus(orderId: $orderId, status: $status, expectedStatus: $expectedStatus) { ...OrderFields }
  }
  ${ORDER_FIELDS}
`

export const UPDATE_STORE_SETTINGS = gql`
  mutation UpdateStoreSettings(
    $acceptingOrders: Boolean
    $closedMessage: String
    $etaMinMinutes: Int
    $etaMaxMinutes: Int
  ) {
    updateStoreSettings(
      acceptingOrders: $acceptingOrders
      closedMessage: $closedMessage
      etaMinMinutes: $etaMinMinutes
      etaMaxMinutes: $etaMaxMinutes
    ) {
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

export const CREATE_CATEGORY = gql`
  mutation CreateCategory($name: String!) {
    createCategory(name: $name) { id name sortOrder }
  }
`

export const UPDATE_CATEGORY = gql`
  mutation UpdateCategory($id: ID!, $name: String, $sortOrder: Int) {
    updateCategory(id: $id, name: $name, sortOrder: $sortOrder) { id name sortOrder }
  }
`

export const DELETE_CATEGORY = gql`
  mutation DeleteCategory($id: ID!) {
    deleteCategory(id: $id)
  }
`

const DISH_FIELDS = 'id name price imageUrl available description spiceLevel vegetarian featured'

export const CREATE_MENU_ITEM = gql`
  mutation CreateMenuItem(
    $name: String!
    $price: Float!
    $categoryId: ID!
    $imageUrl: String
    $description: String
    $spiceLevel: Int
    $vegetarian: Boolean
    $featured: Boolean
  ) {
    createMenuItem(
      name: $name
      price: $price
      categoryId: $categoryId
      imageUrl: $imageUrl
      description: $description
      spiceLevel: $spiceLevel
      vegetarian: $vegetarian
      featured: $featured
    ) { ${DISH_FIELDS} }
  }
`

export const UPDATE_MENU_ITEM = gql`
  mutation UpdateMenuItem(
    $id: ID!
    $name: String
    $price: Float
    $available: Boolean
    $categoryId: ID
    $imageUrl: String
    $description: String
    $spiceLevel: Int
    $vegetarian: Boolean
    $featured: Boolean
  ) {
    updateMenuItem(
      id: $id
      name: $name
      price: $price
      available: $available
      categoryId: $categoryId
      imageUrl: $imageUrl
      description: $description
      spiceLevel: $spiceLevel
      vegetarian: $vegetarian
      featured: $featured
    ) { ${DISH_FIELDS} }
  }
`

export const DELETE_MENU_ITEM = gql`
  mutation DeleteMenuItem($id: ID!) {
    deleteMenuItem(id: $id)
  }
`

export const ASK_ASSISTANT = gql`
  mutation AskAssistant($question: String!, $conversationId: String) {
    askAssistant(question: $question, conversationId: $conversationId) { answer conversationId }
  }
`
