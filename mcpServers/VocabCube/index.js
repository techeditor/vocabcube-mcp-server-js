#!/usr/bin/env node

/**
 * VocabCube MCP Server - 英文单词学习和记忆辅助服务
 * 基于艾宾浩斯遗忘曲线的智能单词学习系统
 * Version: 1.0.0
 */

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

// 导入核心组件
import { ExcelManager } from "./lib/ExcelManager.js";
import { EbbinghausAlgorithm } from "./lib/EbbinghausAlgorithm.js";
import { Logger } from "./lib/Logger.js";

// 获取当前文件路径
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// 初始化日志和数据管理器
const logger = new Logger('VocabCube');
const dataFile = join(__dirname, 'data', 'Middle School English Vocabulary.xlsx');
const excelManager = new ExcelManager(dataFile, 'vocabulary');

// 创建MCP服务器实例
const server = new McpServer({
	name: "VocabCube",
	version: "1.0.0",
});

// 工具1: get_words_by_range - 根据课本范围获取单词
server.tool(
	"get_words_by_range",
	"根据课本范围获取英语单词，支持按课本、单元筛选和随机选择",
	{
		text_book: z.string().optional().describe("课本名称：七上、七下、八上、八下、九全、全部"),
		text_book_subject: z.string().optional().describe("主题名称：如Starter Unit 1、Unit 1等"),
		word_count: z.number().default(1).describe("返回单词数量，默认为1"),
		is_random: z.boolean().default(true).describe("是否随机选择单词，默认为true")
	},
	async ({ text_book, text_book_subject, word_count, is_random }) => {
		try {
			logger.info(`调用get_words_by_range - 课本: ${text_book || '未指定'}, 主题: ${text_book_subject || '未指定'}, 数量: ${word_count}, 随机: ${is_random}`);
			
			const result = await excelManager.findWordsByRange(text_book, text_book_subject, word_count, is_random);
			
			return {
				content: [
					{
						type: "text",
						text: JSON.stringify(result)
					}
				]
			};
		} catch (error) {
			logger.error(`get_words_by_range执行失败: ${error.message}`);
			return {
				content: [
					{
						type: "text",
						text: JSON.stringify({
							success: false,
							error: error.message,
							error_code: "RANGE_QUERY_ERROR",
							timestamp: new Date().toISOString()
						})
					}
				],
				isError: true
			};
		}
	}
);

// 工具2: set_memory_plan - 设置记忆计划
server.tool(
	"set_memory_plan",
	"为指定单词设置基于艾宾浩斯遗忘曲线的记忆复习计划",
	{
		word: z.string().describe("要设置记忆计划的单词"),
		start_time: z.string().optional().describe("开始学习时间，ISO格式，默认为当前时间")
	},
	async ({ word, start_time }) => {
		try {
			const startTime = start_time || new Date().toISOString();
			logger.info(`调用set_memory_plan - 单词: ${word}, 开始时间: ${startTime}`);
			
			// 计算复习时间表
			const reviewSchedule = EbbinghausAlgorithm.calculateReviewSchedule(startTime);
			
			// 更新到Excel
			const result = await excelManager.updateWordMemoryPlan(word, reviewSchedule);
			
			return {
				content: [
					{
						type: "text",
						text: JSON.stringify({
							success: result.success,
							word: result.word,
							review_schedule: reviewSchedule,
							message: result.message
						})
					}
				]
			};
		} catch (error) {
			logger.error(`set_memory_plan执行失败: ${error.message}`);
			return {
				content: [
					{
						type: "text",
						text: JSON.stringify({
							success: false,
							error: error.message,
							error_code: "MEMORY_PLAN_ERROR",
							timestamp: new Date().toISOString()
						})
					}
				],
				isError: true
			};
		}
	}
);

// 工具3: get_review_words - 获取复习单词
server.tool(
	"get_review_words",
	"获取当前需要复习的单词列表，按复习时间排序",
	{
		review_time: z.string().optional().describe("复习时间点，ISO格式，默认为当前时间"),
		word_count: z.number().default(1).describe("返回单词数量，默认为1"),
		is_random: z.boolean().default(true).describe("是否随机选择单词，默认为true")
	},
	async ({ review_time, word_count, is_random }) => {
		try {
			const reviewTime = review_time || new Date().toISOString();
			logger.info(`调用get_review_words - 复习时间: ${reviewTime}, 数量: ${word_count}, 随机: ${is_random}`);
			
			const result = await excelManager.getWordsForReview(reviewTime, word_count, is_random);
			
			return {
				content: [
					{
						type: "text",
						text: JSON.stringify(result)
					}
				]
			};
		} catch (error) {
			logger.error(`get_review_words执行失败: ${error.message}`);
			return {
				content: [
					{
						type: "text",
						text: JSON.stringify({
							success: false,
							error: error.message,
							error_code: "REVIEW_QUERY_ERROR",
							timestamp: new Date().toISOString()
						})
					}
				],
				isError: true
			};
		}
	}
);

// 工具4: mark_review_complete - 标记复习完成
server.tool(
	"mark_review_complete",
	"标记单词复习完成，自动计算下次复习时间",
	{
		word: z.string().describe("完成复习的单词"),
		review_time: z.string().optional().describe("复习完成时间，ISO格式，默认为当前时间")
	},
	async ({ word, review_time }) => {
		try {
			const reviewTime = review_time || new Date().toISOString();
			logger.info(`调用mark_review_complete - 单词: ${word}, 完成时间: ${reviewTime}`);
			
			const result = await excelManager.markReviewComplete(word, reviewTime);
			
			return {
				content: [
					{
						type: "text",
						text: JSON.stringify(result)
					}
				]
			};
		} catch (error) {
			logger.error(`mark_review_complete执行失败: ${error.message}`);
			return {
				content: [
					{
						type: "text",
						text: JSON.stringify({
							success: false,
							error: error.message,
							error_code: "REVIEW_COMPLETE_ERROR",
							timestamp: new Date().toISOString()
						})
					}
				],
				isError: true
			};
		}
	}
);

// 启动服务器主函数
async function main() {
	logger.info("启动VocabCube MCP服务器");

	const transport = new StdioServerTransport();
	await server.connect(transport);

	logger.info("VocabCube MCP服务器已在stdio上运行");
}

// 如果直接运行此文件则启动服务器
import { resolve } from 'node:path';

const currentFile = __filename;
const argFile = process.argv[1] ? resolve(process.argv[1]) : null;

if (argFile && currentFile === argFile) {
	main().catch((error) => {
		logger.error(`启动服务器失败: ${error.message}`);
		process.exit(1);
	});
}

export default server;