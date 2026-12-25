const typeDefs = `#graphql
  scalar DateTime

  enum Role {
    CUSTOMER
    ADMIN
  }

  enum OrderStatus {
    PENDING
    PREPARING
    READY
    COMPLETED
    CANCELLED
  }

  enum PaymentStatus {
    UNPAID
    PAID
  }

  enum PaymentMethod {
    CARD
    CASH
  }

  enum FulfilmentType {
    DELIVERY
    PICKUP
  }

  type Category {
    id: ID!
    name: String!
    sortOrder: Int!
    menuItems: [MenuItem!]!
  }

  type MenuItem {
    id: ID!
    name: String!
    price: Float!
    imageUrl: String
    available: Boolean!
    description: String
    "0 (mild) to 3 (hot)"
    spiceLevel: Int!
    vegetarian: Boolean!
    featured: Boolean!
    category: Category!
  }

  type User {
    id: ID!
    name: String!
    email: String!
    role: Role!
  }

  type AuthPayload {
    token: String!
    user: User!
  }

  type StatusEvent {
    status: OrderStatus!
    changedAt: DateTime!
  }

  type OrderItem {
    id: ID!
    menuItem: MenuItem!
    quantity: Int!
    priceAtOrder: Float!
    note: String
  }

  type Order {
    id: ID!
    orderNumber: Int!
    "The secret part of the customer's tracking link"
    trackingToken: String!
    status: OrderStatus!
    subtotal: Float!
    deliveryFee: Float!
    tax: Float!
    total: Float!
    paymentStatus: PaymentStatus!
    paymentMethod: PaymentMethod!
    paidAt: DateTime
    "When the kitchen received it. Null while a card payment is outstanding."
    placedAt: DateTime
    fulfilment: FulfilmentType!
    contactName: String
    phone: String
    address: String
    area: String
    notes: String
    createdAt: DateTime!
    items: [OrderItem!]!
    statusHistory: [StatusEvent!]!
    "Null for guests, and for anyone but the customer and staff"
    user: User
  }

  type CheckoutSession {
    url: String!
  }

  type PlaceOrderPayload {
    order: Order!
    "Where to pay. Null for cash, for an order that is already paid, and while it cannot be paid."
    checkoutUrl: String
  }

  type StoreSettings {
    acceptingOrders: Boolean!
    closedMessage: String
    etaMinMinutes: Int!
    etaMaxMinutes: Int!
    deliveryFee: Float!
    taxRate: Float!
    cardPaymentsEnabled: Boolean!
  }

  type AssistantReply {
    answer: String!
    "Send this back with the next question, so the assistant remembers what was said"
    conversationId: String
  }

  type SalesPeriod {
    sales: Float!
    orders: Int!
    averageOrder: Float!
    averagePrepMinutes: Float
  }

  type HourPoint {
    hour: Int!
    sales: Float!
    orders: Int!
  }

  type DayPoint {
    "YYYY-MM-DD on the restaurant's calendar"
    date: String!
    sales: Float!
    orders: Int!
  }

  type DishSales {
    menuItemId: ID!
    name: String!
    imageUrl: String
    quantity: Int!
    sales: Float!
  }

  type SalesSummary {
    current: SalesPeriod!
    previous: SalesPeriod!
    byHour: [HourPoint!]!
    byDay: [DayPoint!]!
    topDishes: [DishSales!]!
    unsoldDishes: [MenuItem!]!
    cancelledCount: Int!
    cancelledValue: Float!
  }

  input OrderItemInput {
    menuItemId: ID!
    quantity: Int!
    note: String
  }

  input PlaceOrderInput {
    items: [OrderItemInput!]!
    fulfilment: FulfilmentType!
    paymentMethod: PaymentMethod!
    contactName: String!
    phone: String!
    address: String
    area: String
    notes: String
    "Tracking token of an earlier unpaid order from the same cart"
    replacesToken: String
    """
    Made up by the browser for this order: 16 to 64 letters, digits and hyphens. Sending the
    same key again returns the order it already placed, whatever else is in the input.
    """
    clientKey: String
  }

  type Query {
    categories: [Category!]!
    menuItems: [MenuItem!]!
    me: User
    storeSettings: StoreSettings!
    myOrders: [Order!]!
    trackOrder(token: String!): Order
    activeOrders: [Order!]!
    recentOrders(limit: Int): [Order!]!
    awaitingPaymentCount: Int!
    salesSummary(days: Int!): SalesSummary!
  }

  type Mutation {
    register(name: String!, email: String!, password: String!): AuthPayload!
    login(email: String!, password: String!): AuthPayload!

    placeOrder(input: PlaceOrderInput!): PlaceOrderPayload!
    retryPayment(token: String!): CheckoutSession!
    confirmPayment(token: String!): Order!
    switchToCash(token: String!): Order!
    cancelMyOrder(token: String!): Order!

    "Questions the website cannot answer by itself. Fails with ASSISTANT_OFFLINE when nobody answers."
    askAssistant(question: String!, conversationId: String): AssistantReply!

    updateOrderStatus(orderId: ID!, status: OrderStatus!, expectedStatus: OrderStatus): Order!
    updateStoreSettings(
      acceptingOrders: Boolean
      closedMessage: String
      etaMinMinutes: Int
      etaMaxMinutes: Int
    ): StoreSettings!

    createCategory(name: String!): Category!
    updateCategory(id: ID!, name: String, sortOrder: Int): Category!
    deleteCategory(id: ID!): Boolean!
    createMenuItem(
      name: String!
      price: Float!
      categoryId: ID!
      imageUrl: String
      description: String
      spiceLevel: Int
      vegetarian: Boolean
      featured: Boolean
    ): MenuItem!
    updateMenuItem(
      id: ID!
      name: String
      price: Float
      available: Boolean
      categoryId: ID
      imageUrl: String
      description: String
      spiceLevel: Int
      vegetarian: Boolean
      featured: Boolean
    ): MenuItem!
    deleteMenuItem(id: ID!): Boolean!
  }
`;

module.exports = typeDefs;
