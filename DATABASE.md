# Kudos order records

Run the site with Node.js 24 or newer.

```powershell
node server.cjs
```

Open http://127.0.0.1:3000/products.html. Checkout saves customer details and order requests in `data/kudos.sqlite`. Repeated requests using the same email link to the same customer record. The database is created on first launch.

To view records on the computer running the server, use the following commands.

```powershell
node records.cjs
node records.cjs customer@example.com
```

The second command filters by email. Set `KUDOS_DATA_DIR` to use a different database directory for both commands. `PORT` changes the server port.

These are order requests. Product prices are taken from the shopping cart and require business confirmation. The server currently listens on the local computer only. Customer login and account access are not connected. Existing browser-only orders are not imported automatically.
