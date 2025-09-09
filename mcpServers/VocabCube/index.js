#!/usr/bin/env node

/**
 * VocabCube MCP Server - 英文单词学习和记忆辅助服务
 * 基于艾宾浩斯遗忘曲线的智能单词学习系统
 * Version: 1.0.0
 */

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";

// 导入核心组件（稍后实现）
// import { ExcelManager } from "./lib/ExcelManager.js";
// import { EbbinghausAlgorithm } from "./lib/EbbinghausAlgorithm.js";
// import { Logger } from "./lib/Logger.js";

// 临时日志工具
const logger = {
	info: (message) => {
		const timestamp = new Date().toISOString();
		console.error(`${timestamp} - VocabCube - INFO - ${message}`);
	},
	error: (message) => {
		const timestamp = new Date().toISOString();
		console.error(`${timestamp} - VocabCube - ERROR - ${message}`);
	},
	debug: (message) => {
		const timestamp = new Date().toISOString();
		console.error(`${timestamp} - VocabCube - DEBUG - ${message}`);
	},
};

// 创建MCP服务器实例
const server = new McpServer({
	name: "VocabCube",
	version: "1.0.0",
});

// TODO: 注册工具（稍后实现）
// - get_words_by_range
// - set_memory_plan  
// - get_review_words
// - mark_review_complete

// 启动服务器主函数
async function main() {
	logger.info("启动VocabCube MCP服务器");

	const transport = new StdioServerTransport();
	await server.connect(transport);

	logger.info("VocabCube MCP服务器已在stdio上运行");
}

// 如果直接运行此文件则启动服务器
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';

const currentFile = fileURLToPath(import.meta.url);
const argFile = process.argv[1] ? resolve(process.argv[1]) : null;

if (argFile && currentFile === argFile) {
	main().catch((error) => {
		logger.error(`启动服务器失败: ${error.message}`);
		process.exit(1);
	});
}

export default server;