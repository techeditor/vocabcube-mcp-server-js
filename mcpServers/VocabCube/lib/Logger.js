/**
 * 日志记录工具
 * 提供统一的日志记录格式
 */

export class Logger {
    constructor(serviceName = 'VocabCube') {
        this.serviceName = serviceName;
    }

    /**
     * 记录信息日志
     */
    info(message) {
        const timestamp = new Date().toISOString();
        console.error(`${timestamp} - ${this.serviceName} - INFO - ${message}`);
    }

    /**
     * 记录错误日志
     */
    error(message) {
        const timestamp = new Date().toISOString();
        console.error(`${timestamp} - ${this.serviceName} - ERROR - ${message}`);
    }

    /**
     * 记录调试日志
     */
    debug(message) {
        const timestamp = new Date().toISOString();
        console.error(`${timestamp} - ${this.serviceName} - DEBUG - ${message}`);
    }

    /**
     * 记录警告日志
     */
    warn(message) {
        const timestamp = new Date().toISOString();
        console.error(`${timestamp} - ${this.serviceName} - WARN - ${message}`);
    }
}