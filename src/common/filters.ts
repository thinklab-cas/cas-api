import { ArgumentsHost, Catch, ExceptionFilter, HttpException, HttpStatus, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private log = new Logger('Exception');
  catch(e: unknown, host: ArgumentsHost) {
    const res = host.switchToHttp().getResponse();
    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let body: any = { code: 'INTERNAL', message: 'Hệ thống đang gặp sự cố, vui lòng thử lại sau' };
    if (e instanceof HttpException) {
      status = e.getStatus();
      const r: any = e.getResponse();
      body = typeof r === 'string' ? { message: r } : { ...r };
      if (Array.isArray(body.message)) body.message = body.message.join('; ');
      body.code ??= status === 429 ? 'RATE_LIMIT' : status === 404 ? 'NOT_FOUND' : status === 401 ? 'UNAUTHENTICATED' : status === 403 ? 'FORBIDDEN' : 'ERROR';
      if (status === 429) body.message = 'Bạn thao tác quá nhanh, vui lòng thử lại sau ít phút';
      if (status === 404 && /Cannot (GET|POST|PUT|PATCH|DELETE)/.test(String(body.message))) body.message = 'Không tìm thấy dữ liệu';
      delete body.error;
    } else if (e instanceof Prisma.PrismaClientKnownRequestError) {
      if (e.code === 'P2002') { status = 409; body = { code: 'DUPLICATE', message: 'Dữ liệu bị trùng với bản ghi đã có' }; }
      else if (e.code === 'P2025') { status = 404; body = { code: 'NOT_FOUND', message: 'Không tìm thấy dữ liệu' }; }
      else if (e.code === 'P2003') { status = 409; body = { code: 'IN_USE', message: 'Dữ liệu đang được sử dụng nên không thể thay đổi/xóa' }; }
      else this.log.error(`${e.code} ${e.message}`);
    } else {
      this.log.error(e instanceof Error ? e.stack : String(e));
    }
    res.status(status).json({ statusCode: status, ...body });
  }
}
