// Pruebas de la configuración CORS (lista blanca de orígenes)
import { test } from 'node:test'
import assert from 'node:assert/strict'
import request from 'supertest'

process.env.JWT_SECRET = 'secreto-solo-para-pruebas'
process.env.CORS_ORIGINS = 'https://clinic-project-unab.onrender.com, capacitor://localhost/'
const { default: app } = await import('../src/app.js')
const { allowedOrigins } = await import('../src/config/cors.js')

test('lee la lista de orígenes desde CORS_ORIGINS', () => {
  assert.deepEqual(allowedOrigins('https://a.cl, https://b.cl/'), ['https://a.cl', 'https://b.cl'])
  assert.deepEqual(allowedOrigins(''), ['http://localhost:5173'])
})

test('un origen autorizado recibe las cabeceras CORS', async () => {
  const res = await request(app).get('/api/health').set('Origin', 'capacitor://localhost')
  assert.equal(res.status, 200)
  assert.equal(res.headers['access-control-allow-origin'], 'capacitor://localhost')
})

test('la consulta previa (preflight) de un origen autorizado se acepta', async () => {
  const res = await request(app)
    .options('/api/access/login')
    .set('Origin', 'https://clinic-project-unab.onrender.com')
    .set('Access-Control-Request-Method', 'POST')
    .set('Access-Control-Request-Headers', 'content-type,authorization')
  assert.equal(res.status, 204)
  assert.equal(res.headers['access-control-allow-origin'], 'https://clinic-project-unab.onrender.com')
  assert.match(res.headers['access-control-allow-headers'], /Authorization/)
})

test('un origen no autorizado NO recibe cabeceras CORS (el navegador lo bloquea)', async () => {
  const res = await request(app).get('/api/health').set('Origin', 'https://sitio-malicioso.example')
  assert.equal(res.headers['access-control-allow-origin'], undefined)
})

test('sin Origin (mismo dominio) la API responde normal', async () => {
  const res = await request(app).get('/api/health')
  assert.equal(res.status, 200)
})
