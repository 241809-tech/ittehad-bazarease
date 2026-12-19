import { Body, Controller, Get, Injectable, Module, Post, Patch, Req, UnauthorizedException, ForbiddenException, CanActivate, ExecutionContext } from '@nestjs/common'
import { Reflector } from '@nestjs/core'
import { JwtService } from '@nestjs/jwt'
import { compare, hash } from 'bcryptjs'
import { IsBoolean, IsEmail, IsString, MaxLength, MinLength } from 'class-validator'
import { Database } from './database'
import { Public, Staff, Id, TextField, Optional, found, pick, valid } from './common'

class Login {
  @IsEmail() @MaxLength(200) email!: string
  @IsString() @MinLength(10) @MaxLength(72) password!: string
}
class CreateWorker extends Login { @TextField() name!: string }
class EditWorker {
  @Optional() @TextField() name?: string
  @Optional() @IsBoolean() active?: boolean
  @Optional() @IsString() @MinLength(10) @MaxLength(72) password?: string
}

@Injectable()
export class AccessGuard implements CanActivate {
  constructor(private reflector: Reflector, private db: Database, private jwt: JwtService) { }
  async canActivate(ctx: ExecutionContext) {
    const access = this.reflector.get<string>('access', ctx.getHandler()) || 'Owner'
    if (access === 'Public') return true
    const req = ctx.switchToHttp().getRequest()
    let payload
    try {
      const header = req.headers.authorization || ''
      if (!header.startsWith('Bearer ')) throw Error()
      payload = await this.jwt.verifyAsync(header.slice(7), { algorithms: ['HS256'] })
    } catch { throw new UnauthorizedException() }
    const user = await this.db.sql.one('select id,name,role from staff where id=$1 and active and revision=$2', [payload.sub, payload.rev])
    if (!user) throw new UnauthorizedException()
    if (access === 'Owner' && user.role !== 'Owner') throw new ForbiddenException()
    req.user = user
    return true
  }
}

@Controller()
class AuthController {
  constructor(private db: Database, private jwt: JwtService) { }
  @Public() @Post('auth/login')
  async login(@Body() dto: Login) {
    const row = await this.db.sql.one('select * from staff where email=$1', [dto.email.toLowerCase()])
    if (!row?.active || Buffer.byteLength(dto.password) > 72 || !await compare(dto.password, row.password_hash))
      throw new UnauthorizedException('Invalid credentials')
    return { access_token: await this.jwt.signAsync({ sub: String(row.id), rev: row.revision }), user: pick(row, 'id name role') }
  }
  @Staff() @Get('auth/me') me(@Req() req: any) { return req.user }
  @Get('staff') list() { return this.db.sql.query('select id,name,email,role,active from staff order by id') }
  @Post('staff') async create(@Body() dto: CreateWorker) {
    valid(Buffer.byteLength(dto.password) <= 72, 'Password exceeds 72 bytes')
    const row = await this.db.sql.insert('staff', { name: dto.name, email: dto.email.toLowerCase(), role: 'Worker', password_hash: await hash(dto.password, 12) })
    return pick(row, 'id name email role active')
  }
  @Patch('staff/:id') async edit(@Id() id: number, @Body() dto: EditWorker) {
    if (dto.password) valid(Buffer.byteLength(dto.password) <= 72, 'Password exceeds 72 bytes')
    const pwd = dto.password ? await hash(dto.password, 12) : null
    return found(await this.db.sql.one("update staff set name=coalesce($2,name), active=coalesce($3,active),password_hash=coalesce($4,password_hash),revision=revision+1 where id=$1 and role='Worker' returning id,name,role,active", [id, dto.name ?? null, dto.active ?? null, pwd]))
  }
}
@Module({ controllers: [AuthController] })
export class AuthModule { }
