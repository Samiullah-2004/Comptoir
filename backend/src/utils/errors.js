const { GraphQLError } = require('graphql');

// An error whose message is written for the person using the site. The code lets
// the frontend react without matching on wording.
function userError(message, code = 'BAD_USER_INPUT') {
  return new GraphQLError(message, { extensions: { code } });
}

module.exports = { userError };
