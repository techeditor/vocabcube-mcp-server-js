/**
 * 艾宾浩斯遗忘曲线算法实现
 * 用于计算单词复习时间表
 */

export class EbbinghausAlgorithm {
    // 复习间隔配置（基于艾宾浩斯遗忘曲线）
    static REVIEW_INTERVALS = [
        { minutes: 20, label: 'review_20min' },
        { days: 1, label: 'review_1day' },
        { days: 3, label: 'review_3day' },
        { days: 7, label: 'review_1week' },
        { days: 14, label: 'review_2week' },
        { days: 30, label: 'review_1month' }
    ];

    /**
     * 计算复习时间表
     * @param {string} startTime - 开始学习时间（ISO格式）
     * @returns {Object} 复习时间表
     */
    static calculateReviewSchedule(startTime) {
        try {
            const startDate = new Date(startTime);
            if (isNaN(startDate.getTime())) {
                throw new Error('无效的开始时间格式');
            }

            const schedule = {};
            
            // 计算每个复习时间点
            for (const interval of this.REVIEW_INTERVALS) {
                const reviewDate = new Date(startDate);
                
                if (interval.minutes) {
                    reviewDate.setMinutes(reviewDate.getMinutes() + interval.minutes);
                } else if (interval.days) {
                    reviewDate.setDate(reviewDate.getDate() + interval.days);
                }
                
                schedule[interval.label] = reviewDate.toISOString();
            }

            // 设置第一个复习时间为下次复习时间
            schedule.next_review_time = schedule.review_20min;

            return schedule;
        } catch (error) {
            throw new Error(`计算复习时间表失败: ${error.message}`);
        }
    }

    /**
     * 获取下次复习时间
     * @param {string} currentReview - 当前复习阶段
     * @param {string} completedTime - 完成时间
     * @returns {string} 下次复习时间
     */
    static getNextReviewTime(currentReview, completedTime) {
        try {
            // 找到当前复习阶段在间隔数组中的位置
            const currentIndex = this.REVIEW_INTERVALS.findIndex(
                interval => interval.label === currentReview
            );

            if (currentIndex === -1) {
                throw new Error(`无效的复习阶段: ${currentReview}`);
            }

            // 如果是最后一个阶段，返回'done'
            if (currentIndex === this.REVIEW_INTERVALS.length - 1) {
                return 'done';
            }

            // 获取下一个复习阶段
            const nextInterval = this.REVIEW_INTERVALS[currentIndex + 1];
            const completedDate = new Date(completedTime);
            
            if (isNaN(completedDate.getTime())) {
                throw new Error('无效的完成时间格式');
            }

            const nextReviewDate = new Date(completedDate);
            
            if (nextInterval.minutes) {
                nextReviewDate.setMinutes(nextReviewDate.getMinutes() + nextInterval.minutes);
            } else if (nextInterval.days) {
                nextReviewDate.setDate(nextReviewDate.getDate() + nextInterval.days);
            }

            return nextReviewDate.toISOString();
        } catch (error) {
            throw new Error(`计算下次复习时间失败: ${error.message}`);
        }
    }

    /**
     * 判断是否需要复习
     * @param {string} nextReviewTime - 下次复习时间
     * @param {string} currentTime - 当前时间
     * @returns {boolean} 是否需要复习
     */
    static isReviewDue(nextReviewTime, currentTime) {
        try {
            // 如果已完成所有复习，返回false
            if (nextReviewTime === 'done') {
                return false;
            }

            const nextDate = new Date(nextReviewTime);
            const currentDate = new Date(currentTime);

            if (isNaN(nextDate.getTime()) || isNaN(currentDate.getTime())) {
                throw new Error('无效的时间格式');
            }

            return nextDate <= currentDate;
        } catch (error) {
            throw new Error(`判断复习时间失败: ${error.message}`);
        }
    }

    /**
     * 获取当前应该进行的复习阶段
     * @param {Object} reviewSchedule - 复习时间表
     * @param {string} currentTime - 当前时间
     * @returns {string|null} 当前复习阶段
     */
    static getCurrentReviewStage(reviewSchedule, currentTime) {
        try {
            const currentDate = new Date(currentTime);
            
            // 按时间顺序检查每个复习阶段
            for (const interval of this.REVIEW_INTERVALS) {
                const reviewTime = reviewSchedule[interval.label];
                if (!reviewTime || reviewTime === 'done') {
                    continue;
                }

                const reviewDate = new Date(reviewTime);
                if (reviewDate <= currentDate) {
                    // 检查这个阶段是否已经完成
                    if (reviewTime !== 'done') {
                        return interval.label;
                    }
                }
            }

            return null;
        } catch (error) {
            throw new Error(`获取当前复习阶段失败: ${error.message}`);
        }
    }
}