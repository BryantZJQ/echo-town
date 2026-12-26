import { z } from 'zod'
import { cast, places, motives } from '../engine/world'
const actor = z.enum(castKeys(cast)),
  place = z.enum(castKeys(places))
const clue = z.union([actor, place])
function castKeys<T extends object>(o: T) {
  return Object.keys(o) as [keyof T & string, ...(keyof T & string)[]]
}
export const uuid = z.uuidv4()
export const createInput = z.strictObject({ id: uuid })
export const turnInput = z.strictObject({
  revision: z.number().int().min(0).max(1000000),
  action: z.discriminatedUnion('type', [
    z.strictObject({ type: z.literal('search'), place }),
    z.strictObject({ type: z.literal('call'), actor, mode: z.enum(['deepseek', 'local']) }),
    z.strictObject({ type: z.literal('wait'), steps: z.union([z.literal(1), z.literal(3), z.literal(6)]) }),
    z.strictObject({
      type: z.literal('ask'),
      actor,
      text: z.string().trim().min(1).max(280),
      show: clue.optional(),
      mode: z.enum(['local', 'deepseek']),
    }),
    z.strictObject({
      type: z.literal('accuse'),
      suspect: actor,
      location: place,
      motive: z.enum(castKeys(motives)),
      proof: z.array(clue).length(3),
    }),
  ]),
})
