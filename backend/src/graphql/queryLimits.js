const { GraphQLError, getNamedType, isCompositeType } = require('graphql');

// The largest query of the site selects about 40 fields and starts from two.
const MAX_SELECTIONS = 200;
const MAX_ROOT_FIELDS = 10;

const reject = (message, node) =>
  new GraphQLError(message, { nodes: node, extensions: { code: 'QUERY_TOO_LARGE' } });

// A validation rule, so a query that asks for too much is refused before anything runs.
// - Dishes know their category and categories their dishes: going round that loop
//   multiplies the answer each time, so no field may appear inside itself.
// - Aliases repeat a field at will, so the total is capped, counting a fragment every
//   time it is used.
function queryLimits(context) {
  const schema = context.getSchema();
  let selections = 0;
  let rejected = false;

  const stop = (message, node) => {
    if (!rejected) context.reportError(reject(message, node));
    rejected = true;
  };

  // `path` holds the fields and fragments around this selection. Returns the number of
  // fields it adds to its parent.
  function walk({ selections: nodes }, type, path) {
    let fields = 0;
    for (const node of nodes) {
      if (rejected) break;
      selections += 1;
      if (selections > MAX_SELECTIONS) {
        stop('This query asks for too much at once', node);
      } else if (node.kind === 'Field') {
        fields += 1;
        walkField(node, type, path);
      } else {
        fields += walkFragment(node, type, path);
      }
    }
    return fields;
  }

  function walkField(node, type, path) {
    // Unknown fields and introspection are covered by the rules of graphql itself.
    const field = type.getFields?.()[node.name.value];
    if (!field || !node.selectionSet) return;
    const key = `${type.name}.${field.name}`;
    if (path.includes(key)) {
      stop(`${key} cannot be used inside itself`, node);
      return;
    }
    const inner = getNamedType(field.type);
    if (isCompositeType(inner)) walk(node.selectionSet, inner, [...path, key]);
  }

  function walkFragment(node, type, path) {
    if (node.kind === 'InlineFragment') return walk(node.selectionSet, type, path);
    const key = `...${node.name.value}`;
    const fragment = context.getFragment(node.name.value);
    if (!fragment || path.includes(key)) return 0;
    return walk(fragment.selectionSet, type, [...path, key]);
  }

  return {
    OperationDefinition(node) {
      const root = schema.getRootType(node.operation);
      if (root && walk(node.selectionSet, root, []) > MAX_ROOT_FIELDS) {
        stop('This request does too many things at once', node);
      }
      return false;
    },
  };
}

module.exports = { queryLimits, MAX_SELECTIONS, MAX_ROOT_FIELDS };
