export function mergeTickets(current, incoming) {
  const order = [];
  const byId = new Map();

  for (const ticket of [...current, ...incoming]) {
    if (!byId.has(ticket.id)) order.push(ticket.id); // 首次出现的顺序
    byId.set(ticket.id, ticket);                     // 最后一条覆盖
  }

  return order.map((id) => byId.get(id));
}
