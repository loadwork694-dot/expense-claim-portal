exports.claimAccessFilter = (user) => {
  const filter = { companyId: user.companyId };
  if (user.role === 'Employee') {
    filter.employee = user.id;
  }
  return filter;
};
