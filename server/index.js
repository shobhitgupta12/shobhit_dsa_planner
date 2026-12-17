import 'dotenv/config'
import mongoose from 'mongoose'
import { createApp } from './app.js'
const port = Number(process.env.PORT || 4100)
const uri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/shobhit_prep_os'
async function connect() {
  try {
    await mongoose.connect(uri, { serverSelectionTimeoutMS: 3500, heartbeatFrequencyMS: 3000 })
    console.log('MongoDB connected')
  } catch {
    console.error('Cannot reach MongoDB. Check MONGODB_URI. Retrying in 10s.')
    setTimeout(connect, 10000)
  }
}
connect()
createApp(process.argv.includes('--production')).listen(port, '127.0.0.1', () =>
  console.log('PrepOS http://127.0.0.1:' + port),
)
