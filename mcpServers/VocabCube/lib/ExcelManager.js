/**
 * Excel数据处理管理器
 * 负责Excel文件的读取、写入和数据管理
 */

import * as XLSX from 'xlsx';
import { readFileSync, writeFileSync, existsSync } from 'fs';
import { Logger } from './Logger.js';

export class ExcelManager {
    constructor(filePath, worksheetName = 'vocabulary') {
        this.filePath = filePath;
        this.worksheetName = worksheetName;
        this.workbook = null;
        this.worksheet = null;
        this.logger = new Logger('ExcelManager');
        
        // 定义Excel列映射
        this.columnMapping = {
            text_book: 'A',           // 课本名称
            text_book_subject: 'B',   // 主题名称  
            word: 'C',                // 单词
            chinese: 'D',             // 中文释义
            phonetic: 'E',            // 音标
            review_20min: 'F',        // 20分钟后复习时间
            review_1day: 'G',         // 1天后复习时间
            review_3day: 'H',         // 3天后复习时间
            review_1week: 'I',        // 1周后复习时间
            review_2week: 'J',        // 2周后复习时间
            review_1month: 'K',       // 1个月后复习时间
            next_review_time: 'L'     // 下次复习时间
        };
    }

    /**
     * 检查Excel文件是否存在
     * @returns {boolean} 文件是否存在
     */
    async checkFileExists() {
        try {
            return existsSync(this.filePath);
        } catch (error) {
            this.logger.error(`检查文件存在性失败: ${error.message}`);
            return false;
        }
    }

    /**
     * 加载Excel工作簿
     */
    async loadWorkbook() {
        try {
            this.logger.info(`开始加载Excel文件: ${this.filePath}`);
            
            // 检查文件是否存在
            if (!existsSync(this.filePath)) {
                throw new Error(`Excel文件不存在: ${this.filePath}`);
            }

            // 读取Excel文件
            const fileBuffer = readFileSync(this.filePath);
            this.workbook = XLSX.read(fileBuffer, { type: 'buffer' });
            
            this.logger.info(`Excel文件加载成功，包含工作表: ${this.workbook.SheetNames.join(', ')}`);
            
            // 获取默认工作表
            this.worksheet = this.getWorksheet(this.worksheetName);
            
            return this.workbook;
        } catch (error) {
            this.logger.error(`加载Excel文件失败: ${error.message}`);
            throw error;
        }
    }

    /**
     * 获取指定工作表
     */
    getWorksheet(sheetName) {
        try {
            if (!this.workbook) {
                throw new Error('工作簿未加载，请先调用loadWorkbook()');
            }

            if (!this.workbook.SheetNames.includes(sheetName)) {
                throw new Error(`工作表 '${sheetName}' 不存在。可用工作表: ${this.workbook.SheetNames.join(', ')}`);
            }

            const worksheet = this.workbook.Sheets[sheetName];
            this.logger.info(`成功获取工作表: ${sheetName}`);
            
            return worksheet;
        } catch (error) {
            this.logger.error(`获取工作表失败: ${error.message}`);
            throw error;
        }
    }

    /**
     * 验证Excel文件格式和必要列
     */
    validateWorksheetStructure() {
        try {
            if (!this.worksheet) {
                throw new Error('工作表未加载');
            }

            // 检查必要的列是否存在（检查第一行标题）
            const requiredColumns = ['text_book', 'text_book_subject', 'word', 'chinese'];
            const missingColumns = [];

            for (const column of requiredColumns) {
                const cellAddress = `${this.columnMapping[column]}1`;
                const cell = this.worksheet[cellAddress];
                if (!cell || !cell.v) {
                    missingColumns.push(column);
                }
            }

            if (missingColumns.length > 0) {
                throw new Error(`缺少必要的列: ${missingColumns.join(', ')}`);
            }

            this.logger.info('Excel文件格式验证通过');
            return true;
        } catch (error) {
            this.logger.error(`Excel文件格式验证失败: ${error.message}`);
            throw error;
        }
    }

    /**
     * 获取工作表的数据范围
     */
    getDataRange() {
        if (!this.worksheet) {
            throw new Error('工作表未加载');
        }

        const range = XLSX.utils.decode_range(this.worksheet['!ref']);
        this.logger.debug(`数据范围: ${XLSX.utils.encode_range(range)}`);
        
        return range;
    }

    /**
     * 根据行号获取单词数据
     */
    getWordDataByRow(rowIndex) {
        try {
            const wordData = {};
            
            for (const [field, column] of Object.entries(this.columnMapping)) {
                const cellAddress = `${column}${rowIndex}`;
                const cell = this.worksheet[cellAddress];
                wordData[field] = cell ? cell.v : null;
            }

            return wordData;
        } catch (error) {
            this.logger.error(`获取行数据失败 (行${rowIndex}): ${error.message}`);
            throw error;
        }
    }

    /**
     * 按范围查找单词
     * @param {string} textBook - 课本名称（七上、七下、八上、八下、九全、全部）
     * @param {string} subject - 主题名称（可选）
     * @param {number} count - 返回单词数量
     * @param {boolean} isRandom - 是否随机选择
     * @returns {Object} 查询结果
     */
    async findWordsByRange(textBook, subject, count = 1, isRandom = true) {
        try {
            this.logger.info(`查找单词 - 课本: ${textBook || '未指定'}, 主题: ${subject || '未指定'}, 数量: ${count}, 随机: ${isRandom}`);
            
            if (!this.worksheet) {
                await this.loadWorkbook();
            }

            // 参数验证
            if (subject && !textBook) {
                throw new Error('如果提供了主题名称，则必须同时提供课本名称');
            }

            const validTextBooks = ['七上', '七下', '八上', '八下', '九全', '全部'];
            if (textBook && !validTextBooks.includes(textBook)) {
                throw new Error(`无效的课本名称。有效值: ${validTextBooks.join(', ')}`);
            }

            // 获取数据范围
            const range = this.getDataRange();
            const matchingWords = [];

            // 遍历所有数据行（跳过标题行）
            for (let rowIndex = 2; rowIndex <= range.e.r + 1; rowIndex++) {
                const wordData = this.getWordDataByRow(rowIndex);
                
                // 跳过空行
                if (!wordData.word) {
                    continue;
                }

                // 课本筛选
                if (textBook && textBook !== '全部') {
                    if (wordData.text_book !== textBook) {
                        continue;
                    }
                }

                // 主题筛选
                if (subject) {
                    if (wordData.text_book_subject !== subject) {
                        continue;
                    }
                }

                // 添加行号信息用于后续更新
                wordData._rowIndex = rowIndex;
                matchingWords.push(wordData);
            }

            this.logger.info(`找到 ${matchingWords.length} 个匹配的单词`);

            // 处理结果
            let selectedWords = [];
            const totalAvailable = matchingWords.length;

            if (totalAvailable === 0) {
                return {
                    success: true,
                    words: [],
                    total_available: 0,
                    message: '未找到符合条件的单词'
                };
            }

            // 选择单词
            if (isRandom) {
                // 随机选择
                const shuffled = [...matchingWords].sort(() => Math.random() - 0.5);
                selectedWords = shuffled.slice(0, Math.min(count, totalAvailable));
            } else {
                // 按顺序选择
                selectedWords = matchingWords.slice(0, Math.min(count, totalAvailable));
            }

            // 清理内部字段
            selectedWords = selectedWords.map(word => {
                const { _rowIndex, ...cleanWord } = word;
                return cleanWord;
            });

            const result = {
                success: true,
                words: selectedWords,
                total_available: totalAvailable,
                message: totalAvailable < count ? 
                    `请求 ${count} 个单词，但只找到 ${totalAvailable} 个符合条件的单词` : 
                    `成功返回 ${selectedWords.length} 个单词`
            };

            this.logger.info(`查询完成 - 返回 ${selectedWords.length} 个单词`);
            return result;

        } catch (error) {
            this.logger.error(`按范围查找单词失败: ${error.message}`);
            throw error;
        }
    }

    /**
     * 更新单词记忆计划
     * @param {string} word - 单词
     * @param {Object} reviewSchedule - 复习时间表
     * @returns {Object} 更新结果
     */
    async updateWordMemoryPlan(word, reviewSchedule) {
        try {
            this.logger.info(`更新单词记忆计划: ${word}`);
            
            if (!this.worksheet) {
                await this.loadWorkbook();
            }

            // 查找单词所在的行
            const range = this.getDataRange();
            let wordRowIndex = null;

            for (let rowIndex = 2; rowIndex <= range.e.r + 1; rowIndex++) {
                const wordData = this.getWordDataByRow(rowIndex);
                if (wordData.word === word) {
                    wordRowIndex = rowIndex;
                    break;
                }
            }

            if (!wordRowIndex) {
                throw new Error(`未找到单词: ${word}`);
            }

            // 更新复习时间表到Excel
            const reviewFields = ['review_20min', 'review_1day', 'review_3day', 'review_1week', 'review_2week', 'review_1month', 'next_review_time'];
            
            for (const field of reviewFields) {
                if (reviewSchedule[field]) {
                    this.updateCellValue(wordRowIndex, field, reviewSchedule[field]);
                }
            }

            // 保存文件
            await this.saveWorkbook();

            this.logger.info(`单词 ${word} 的记忆计划更新完成`);
            
            return {
                success: true,
                word: word,
                row_index: wordRowIndex,
                review_schedule: reviewSchedule,
                message: `单词 ${word} 的记忆计划已设置`
            };

        } catch (error) {
            this.logger.error(`更新单词记忆计划失败: ${error.message}`);
            throw error;
        }
    }

    /**
     * 获取需要复习的单词
     * @param {string} reviewTime - 复习时间点（ISO格式），默认为当前时间
     * @param {number} count - 返回单词数量
     * @param {boolean} isRandom - 是否随机选择
     * @returns {Object} 查询结果
     */
    async getWordsForReview(reviewTime = null, count = 1, isRandom = true) {
        try {
            // 使用当前时间作为默认复习时间
            const currentTime = reviewTime || new Date().toISOString();
            this.logger.info(`查找复习单词 - 复习时间: ${currentTime}, 数量: ${count}, 随机: ${isRandom}`);
            
            if (!this.worksheet) {
                await this.loadWorkbook();
            }

            // 获取数据范围
            const range = this.getDataRange();
            const dueWords = [];

            // 遍历所有数据行（跳过标题行）
            for (let rowIndex = 2; rowIndex <= range.e.r + 1; rowIndex++) {
                const wordData = this.getWordDataByRow(rowIndex);
                
                // 跳过空行
                if (!wordData.word) {
                    continue;
                }

                // 检查是否有复习时间设置
                if (!wordData.next_review_time) {
                    continue;
                }

                // 跳过已完成所有复习的单词
                if (wordData.next_review_time === 'done') {
                    continue;
                }

                // 检查是否到了复习时间
                try {
                    const nextReviewDate = new Date(wordData.next_review_time);
                    const currentDate = new Date(currentTime);
                    
                    if (nextReviewDate <= currentDate) {
                        // 添加行号信息用于后续更新
                        wordData._rowIndex = rowIndex;
                        wordData._nextReviewDate = nextReviewDate;
                        dueWords.push(wordData);
                    }
                } catch (dateError) {
                    this.logger.warn(`无效的复习时间格式 (行${rowIndex}): ${wordData.next_review_time}`);
                    continue;
                }
            }

            this.logger.info(`找到 ${dueWords.length} 个需要复习的单词`);

            // 处理结果
            let selectedWords = [];
            const totalDue = dueWords.length;

            if (totalDue === 0) {
                return {
                    success: true,
                    words: [],
                    review_time: currentTime,
                    total_due: 0,
                    message: '当前没有需要复习的单词'
                };
            }

            // 选择单词
            if (isRandom) {
                // 随机选择
                const shuffled = [...dueWords].sort(() => Math.random() - 0.5);
                selectedWords = shuffled.slice(0, Math.min(count, totalDue));
            } else {
                // 按next_review_time时间顺序排序
                const sorted = [...dueWords].sort((a, b) => a._nextReviewDate - b._nextReviewDate);
                selectedWords = sorted.slice(0, Math.min(count, totalDue));
            }

            // 清理内部字段
            selectedWords = selectedWords.map(word => {
                const { _rowIndex, _nextReviewDate, ...cleanWord } = word;
                return cleanWord;
            });

            const result = {
                success: true,
                words: selectedWords,
                review_time: currentTime,
                total_due: totalDue,
                message: totalDue < count ? 
                    `请求 ${count} 个单词，但只有 ${totalDue} 个需要复习` : 
                    `成功返回 ${selectedWords.length} 个需要复习的单词`
            };

            this.logger.info(`复习查询完成 - 返回 ${selectedWords.length} 个单词`);
            return result;

        } catch (error) {
            this.logger.error(`获取复习单词失败: ${error.message}`);
            throw error;
        }
    }

    /**
     * 标记复习完成
     * @param {string} word - 单词
     * @param {string} reviewTime - 复习完成时间
     * @returns {Object} 更新结果
     */
    async markReviewComplete(word, reviewTime = null) {
        try {
            const completedTime = reviewTime || new Date().toISOString();
            this.logger.info(`标记复习完成: ${word} (${completedTime})`);
            
            if (!this.worksheet) {
                await this.loadWorkbook();
            }

            // 查找单词所在的行
            const range = this.getDataRange();
            let wordRowIndex = null;
            let wordData = null;

            for (let rowIndex = 2; rowIndex <= range.e.r + 1; rowIndex++) {
                const data = this.getWordDataByRow(rowIndex);
                if (data.word === word) {
                    wordRowIndex = rowIndex;
                    wordData = data;
                    break;
                }
            }

            if (!wordRowIndex) {
                throw new Error(`未找到单词: ${word}`);
            }

            if (!wordData.next_review_time || wordData.next_review_time === 'done') {
                throw new Error(`单词 ${word} 没有设置复习计划或已完成所有复习`);
            }

            // 确定当前应该完成的复习阶段
            const reviewStages = ['review_20min', 'review_1day', 'review_3day', 'review_1week', 'review_2week', 'review_1month'];
            let currentStage = null;
            let nextStage = null;

            // 找到当前的复习阶段
            for (let i = 0; i < reviewStages.length; i++) {
                const stage = reviewStages[i];
                const stageTime = wordData[stage];
                
                if (stageTime && stageTime !== 'done') {
                    const stageDate = new Date(stageTime);
                    const currentDate = new Date(completedTime);
                    
                    if (stageDate <= currentDate) {
                        currentStage = stage;
                        nextStage = i < reviewStages.length - 1 ? reviewStages[i + 1] : null;
                        break;
                    }
                }
            }

            if (!currentStage) {
                throw new Error(`单词 ${word} 当前没有到期的复习任务`);
            }

            // 标记当前阶段为完成
            this.updateCellValue(wordRowIndex, currentStage, 'done');

            // 计算下次复习时间
            let nextReviewTime;
            if (nextStage) {
                // 还有下一个复习阶段
                nextReviewTime = wordData[nextStage];
                if (!nextReviewTime) {
                    // 如果下一阶段时间不存在，基于当前时间计算
                    const { EbbinghausAlgorithm } = await import('./EbbinghausAlgorithm.js');
                    nextReviewTime = EbbinghausAlgorithm.getNextReviewTime(currentStage, completedTime);
                }
            } else {
                // 所有复习完成
                nextReviewTime = 'done';
            }

            // 更新下次复习时间
            this.updateCellValue(wordRowIndex, 'next_review_time', nextReviewTime);

            // 保存文件
            await this.saveWorkbook();

            this.logger.info(`单词 ${word} 的复习标记完成 - 当前阶段: ${currentStage}, 下次复习: ${nextReviewTime}`);
            
            return {
                success: true,
                word: word,
                completed_review: currentStage,
                next_review_time: nextReviewTime,
                message: nextReviewTime === 'done' ? 
                    `单词 ${word} 已完成所有复习` : 
                    `单词 ${word} 已完成 ${currentStage} 复习，下次复习时间: ${nextReviewTime}`
            };

        } catch (error) {
            this.logger.error(`标记复习完成失败: ${error.message}`);
            throw error;
        }
    }

    /**
     * 保存工作簿
     */
    async saveWorkbook() {
        try {
            if (!this.workbook) {
                throw new Error('工作簿未加载，无法保存');
            }

            this.logger.info(`开始保存Excel文件: ${this.filePath}`);
            
            // 创建备份文件名
            const backupPath = this.filePath.replace('.xlsx', '_backup.xlsx');
            
            try {
                // 先创建备份
                if (existsSync(this.filePath)) {
                    const originalBuffer = readFileSync(this.filePath);
                    writeFileSync(backupPath, originalBuffer);
                    this.logger.info(`创建备份文件: ${backupPath}`);
                }
            } catch (backupError) {
                this.logger.warn(`创建备份失败: ${backupError.message}`);
            }

            // 保存工作簿
            const buffer = XLSX.write(this.workbook, { type: 'buffer', bookType: 'xlsx' });
            writeFileSync(this.filePath, buffer);
            
            this.logger.info('Excel文件保存成功');
            return true;
        } catch (error) {
            this.logger.error(`保存Excel文件失败: ${error.message}`);
            throw error;
        }
    }

    /**
     * 更新单元格值
     */
    updateCellValue(rowIndex, field, value) {
        try {
            if (!this.worksheet) {
                throw new Error('工作表未加载');
            }

            const column = this.columnMapping[field];
            if (!column) {
                throw new Error(`未知的字段: ${field}`);
            }

            const cellAddress = `${column}${rowIndex}`;
            
            // 创建或更新单元格
            if (!this.worksheet[cellAddress]) {
                this.worksheet[cellAddress] = {};
            }
            
            this.worksheet[cellAddress].v = value;
            this.worksheet[cellAddress].t = typeof value === 'number' ? 'n' : 's';
            
            this.logger.debug(`更新单元格 ${cellAddress}: ${value}`);
            return true;
        } catch (error) {
            this.logger.error(`更新单元格失败: ${error.message}`);
            throw error;
        }
    }
}