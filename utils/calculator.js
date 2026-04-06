/**
 * utils/calculator.js
 * 费用计算核心逻辑（从 Web 版直接迁移，无框架依赖）
 */

/**
 * 计算所有参与者的费用分摊
 * @param {Array} timeSlots
 * @param {Array} courtRates
 * @param {Array} shuttlecocks
 * @returns {Array} ParticipantCost[]
 */
function calculateCosts(timeSlots, courtRates, shuttlecocks) {
    const participantCosts = {};

    // 初始化所有参与者
    timeSlots.forEach(slot => {
        slot.participants.forEach(participant => {
            if (!participantCosts[participant]) {
                participantCosts[participant] = {
                    name: participant,
                    totalCost: 0,
                    courtCost: 0,
                    shuttlecockCost: 0,
                    sessions: 0,
                    paidCourtFee: 0,
                    actualAmount: 0
                };
            }
        });
    });

    // 计算每个时间段的费用
    timeSlots.forEach(slot => {
        const courtRate = courtRates.find(r => r.id === slot.selectedCourtRateId);
        if (!courtRate) return;

        const totalCourtCost = courtRate.hourlyRate * slot.courtCount;

        // 羽毛球费用（支持多球类型 + 兼容旧数据）
        let totalShuttlecockCost = 0;
        if (slot.shuttlecockConsumptions && slot.shuttlecockConsumptions.length > 0) {
            totalShuttlecockCost = slot.shuttlecockConsumptions.reduce((sum, consumption) => {
                const sc = shuttlecocks.find(s => s.id === consumption.shuttlecockId);
                return sum + (sc ? sc.price * consumption.count : 0);
            }, 0);
        } else if (slot.selectedShuttlecockId && slot.shuttlecockCount !== undefined) {
            const sc = shuttlecocks.find(s => s.id === slot.selectedShuttlecockId);
            if (sc) totalShuttlecockCost = sc.price * slot.shuttlecockCount;
        }

        // 计算有效参与人数（排除参与度为 0 的人）
        const totalEffective = slot.participants.reduce((sum, p) => {
            const ratio = slot.participantRatios && slot.participantRatios[p] !== undefined
                ? slot.participantRatios[p] : 1;
            return ratio > 0 ? sum + ratio : sum;
        }, 0);

        const effectiveParticipants = totalEffective > 0 ? totalEffective : slot.participants.length;
        const courtPerUnit = totalCourtCost / effectiveParticipants;
        const scPerUnit = totalShuttlecockCost / effectiveParticipants;

        slot.participants.forEach(participant => {
            const ratio = slot.participantRatios && slot.participantRatios[participant] !== undefined
                ? slot.participantRatios[participant] : 1;

            if (ratio > 0) {
                const courtForP = courtPerUnit * ratio;
                const scForP = scPerUnit * ratio;
                participantCosts[participant].courtCost += courtForP;
                participantCosts[participant].shuttlecockCost += scForP;
                participantCosts[participant].totalCost += courtForP + scForP;
                participantCosts[participant].sessions += ratio;
            }

            // 垫付金额（无论参与度如何）
            const paid = slot.courtPayers && slot.courtPayers[participant] || 0;
            if (paid > 0) {
                participantCosts[participant].paidCourtFee += paid;
            }
        });
    });

    // 计算实际应收/应付
    Object.values(participantCosts).forEach(p => {
        p.actualAmount = p.totalCost - p.paidCourtFee;
    });

    return Object.values(participantCosts).sort((a, b) => a.name.localeCompare(b.name));
}

/**
 * 获取时间段的羽毛球费用详情列表
 */
function getShuttlecockDetails(slot, shuttlecocks) {
    if (slot.shuttlecockConsumptions && slot.shuttlecockConsumptions.length > 0) {
        return slot.shuttlecockConsumptions.map(c => {
            const sc = shuttlecocks.find(s => s.id === c.shuttlecockId);
            return {
                name: sc ? `${sc.brand} ${sc.model}` : '未知羽毛球',
                count: c.count,
                price: sc ? sc.price : 0
            };
        });
    } else if (slot.selectedShuttlecockId && slot.shuttlecockCount !== undefined) {
        const sc = shuttlecocks.find(s => s.id === slot.selectedShuttlecockId);
        if (sc) {
            return [{ name: `${sc.brand} ${sc.model}`, count: slot.shuttlecockCount, price: sc.price }];
        }
    }
    return [];
}

/**
 * 格式化金额为固定两位小数字符串
 */
function formatMoney(num) {
    return Number(num).toFixed(2);
}

/**
 * 格式化日期为中文显示
 */
function formatDate(dateStr) {
    const weekDays = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
    const d = new Date(dateStr);
    const year = d.getFullYear();
    const month = d.getMonth() + 1;
    const day = d.getDate();
    const weekDay = weekDays[d.getDay()];
    return `${year}年${month}月${day}日 ${weekDay}`;
}

module.exports = {
    calculateCosts,
    getShuttlecockDetails,
    formatMoney,
    formatDate
};
