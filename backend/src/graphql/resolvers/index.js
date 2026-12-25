const { DateTimeResolver } = require('graphql-scalars');
const assistant = require('./assistant');
const auth = require('./auth');
const menu = require('./menu');
const orders = require('./orders');
const store = require('./store');

const areas = [assistant, auth, menu, orders, store];

module.exports = {
  DateTime: DateTimeResolver,
  ...Object.assign({}, ...areas.map((area) => area.types)),
  Query: Object.assign({}, ...areas.map((area) => area.Query)),
  Mutation: Object.assign({}, ...areas.map((area) => area.Mutation)),
};
