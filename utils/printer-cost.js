function roundMoney(value) {
  return Math.round(value * 100) / 100;
}

function calculateDepreciationPerHour(price, serviceCost, depreciationTime) {
  const total = Number(price) + Number(serviceCost);
  const hours = Number(depreciationTime);

  if (!Number.isFinite(total) || !Number.isFinite(hours) || hours <= 0) {
    return 0;
  }

  return roundMoney(total / hours);
}

module.exports = { calculateDepreciationPerHour };
