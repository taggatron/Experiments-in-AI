module.exports = (req, res) => {
  res.setHeader('Cache-Control', 'public, max-age=300, s-maxage=3600')
  res.setHeader('Access-Control-Allow-Origin', '*')
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS')
  if (req.method === 'OPTIONS') {
    res.status(204).end()
    return
  }
  const apiKey = process.env.FIREBASE_MP_API_KEY || ''
  if (!apiKey) {
    res.status(503).json({ error: 'Multiplayer config unavailable' })
    return
  }
  res.status(200).json({
    apiKey,
    authDomain: 'minas-tirith-rts-mp.firebaseapp.com',
    databaseURL: 'https://minas-tirith-rts-mp-default-rtdb.europe-west1.firebasedatabase.app',
    projectId: 'minas-tirith-rts-mp',
    storageBucket: 'minas-tirith-rts-mp.firebasestorage.app',
    messagingSenderId: '961696058174',
    appId: '1:961696058174:web:ec1256d6783d9f0b67ba6f'
  })
}
