import 'reflect-metadata'
import { NestFactory, APP_GUARD } from '@nestjs/core'
import { NestExpressApplication } from '@nestjs/platform-express'
import { Module, Global, Controller, Get, ValidationPipe, Catch, ArgumentsHost, HttpException, ExceptionFilter } from '@nestjs/common'
import { JwtModule } from '@nestjs/jwt'
import { resolve } from 'node:path'
import { existsSync } from 'node:fs'
import { Database } from './database'
import { Public } from './common'
import { AccessGuard, AuthModule } from './auth'
import { CatalogueModule } from './catalogue'
import { SalesModule } from './sales'
import { OrderModule } from './orders'
import { ReportModule } from './reports'

@Catch()
class ApiErrors implements ExceptionFilter {
  catch(e: any, ctx: ArgumentsHost) {
    let status = 500, message: any = 'Operation failed'
    if (e instanceof HttpException) {
      status = e.getStatus()
      const body = e.getResponse() as any
      message = body.message || body
    } else if (['23505', '23503', '23514', '40001', '40P01'].includes(e.code)) {
      status = 409
      message = 'Duplicate, referenced or conflicting record'
    } else if (String(e.code).startsWith('22')) {
      status = 400
      message = 'Invalid field value'
    }
    if (status === 500) console.error('Request failed', e.code || e.name)
    ctx.switchToHttp().getResponse().status(status).json({ statusCode: status, message })
  }
}
@Controller()
class Health {
  constructor(private db: Database) { }
  @Public() @Get('health') async health() {
    await this.db.sql.query('select id from products limit 1')
    return { status: 'ok', database: 'connected' }
  }
}
@Global()
@Module({
  imports: [JwtModule.registerAsync({
    useFactory: () => {
      const secret = process.env.JWT_SECRET
      if (!secret || secret.length < 32) throw Error('Run npm run setup or configure JWT_SECRET')
      return { secret, signOptions: { expiresIn: '2h' } }
    }
  })],
  providers: [{ provide: Database, useFactory: () => new Database().connect() }],
  exports: [Database, JwtModule]
})
class CoreModule { }
@Module({
  imports: [CoreModule, AuthModule, CatalogueModule, SalesModule, OrderModule, ReportModule],
  controllers: [Health], providers: [{ provide: APP_GUARD, useClass: AccessGuard }]
})
class AppModule { }

export async function createApp() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, { logger: ['error', 'warn'] })
  app.enableShutdownHooks()
  app.enableCors({ origin: process.env.CORS_ORIGIN || 'http://localhost:5173' })
  app.use((_req: any, res: any, next: any) => {
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader('Cache-Control', 'no-store')
    res.setHeader('Referrer-Policy', 'no-referrer')
    next()
  })
  app.useStaticAssets(resolve('uploads'), { prefix: '/uploads/', index: false })
  app.useStaticAssets(resolve('public'), { prefix: '/docs/' })
  const swagger = resolve('server/node_modules/swagger-ui-dist')
  if (existsSync(swagger)) app.useStaticAssets(swagger, { prefix: '/swagger/' })
  app.useGlobalFilters(new ApiErrors())
  app.useGlobalPipes(new ValidationPipe({ transform: true, whitelist: true, forbidNonWhitelisted: true, forbidUnknownValues: true, validationError: { target: false, value: false } }))
  return app
}
if (require.main === module) createApp().then(async app => {
  await app.listen(Number(process.env.PORT || 3100), process.env.BIND_HOST || '127.0.0.1')
  console.log('ITTEHAD BAZAAREASE API listening on port ' + (app.getHttpServer().address() as any).port)
})
