import { BadRequestException, ConflictException, NotFoundException, Param, ParseIntPipe, SetMetadata, ForbiddenException, applyDecorators } from '@nestjs/common'
import { IsInt, IsString, Matches, Max, Min, MaxLength, ValidateIf, IsNumber } from 'class-validator'
import { createHash, randomBytes } from 'node:crypto'
import { Row } from './database'

export const Public = () => SetMetadata('access', 'Public')
export const Staff = () => SetMetadata('access', 'Staff')
export const Id = () => Param('id', new ParseIntPipe(), {
  transform(value: number) {
    valid(value > 0 && Number.isSafeInteger(value), 'Expected a positive identifier')
    return value
  }
})
export const TextField = (limit = 120) => applyDecorators(IsString(), Matches(/\S/), MaxLength(limit))
export const Optional = () => ValidateIf((_, x) => x !== undefined)
export const Positive = () => applyDecorators(IsInt(), Min(1), Max(2147483647))
export const Price = () => applyDecorators(IsNumber({ maxDecimalPlaces: 2 }), Min(0), Max(9999999999.99))
export const token = () => randomBytes(24).toString('hex')
export const fingerprint = (v: unknown) => createHash('sha256').update(JSON.stringify(v)).digest('hex')
export function check(ok: unknown, msg: string) { if (!ok) throw new ConflictException(msg) }
export function valid(ok: unknown, msg: string) { if (!ok) throw new BadRequestException(msg) }
export function found<T>(row: T): T { if (!row) throw new NotFoundException('Record not found'); return row }
export function owner(user: Row) { if (user.role !== 'Owner') throw new ForbiddenException() }
export function total(lines: Row[]) {
  let cents = 0n
  for (const item of lines) cents += BigInt(Math.round(Number(item.unit_price) * 100)) * BigInt(item.quantity)
  valid(cents <= 999999999999n, 'Total exceeds the PKR amount limit')
  return (Number(cents) / 100).toFixed(2)
}
export function pick(data: Row, keys: string) {
  return Object.fromEntries(keys.split(' ').filter(k => data[k] !== undefined).map(k => [k, data[k]]))
}
export class Reason { @TextField(500) reason!: string }
