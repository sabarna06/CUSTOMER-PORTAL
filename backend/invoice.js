const express = require('express');
const router = express.Router();
const axios = require('axios');
const { XMLParser } = require('fast-xml-parser');

const SAP_URL = 'http://172.17.19.24:8000/sap/bc/srt/scs/sap/zsrv_invoice2?sap-client=100';
const SAP_USERNAME = 'K901533';
const SAP_PASSWORD = 'Sabarna@kaar@0611@';

let lastPdfCache = []; 

router.post('/invoice', async (req, res) => {
  let { customerId } = req.body;
  if (!customerId) return res.status(400).json({ error: 'Customer ID is required' });

  const paddedCustomerId = String(customerId).trim().padStart(10, '0');

  const soapRequest = `
    <soapenv:Envelope xmlns:soapenv="http://schemas.xmlsoap.org/soap/envelope/"
                      xmlns:urn="urn:sap-com:document:sap:rfc:functions">
       <soapenv:Header/>
       <soapenv:Body>
          <urn:ZFM_CUSTOM_INVOICE2>
             <WF_CUSTOMER_ID>${paddedCustomerId}</WF_CUSTOMER_ID>
          </urn:ZFM_CUSTOM_INVOICE2>
       </soapenv:Body>
    </soapenv:Envelope>
  `;

  try {
    const response = await axios.post(SAP_URL, soapRequest, {
      headers: {
        'Content-Type': 'text/xml;charset=UTF-8',
        'SOAPAction': 'urn:sap-com:document:sap:rfc:functions:ZFM_CUSTOM_INVOICE2',
      },
      auth: { username: SAP_USERNAME, password: SAP_PASSWORD },
    });

    console.log("📦 Raw SAP XML:", response.data);

    const parser = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: '' });
    const parsed = parser.parse(response.data);

    console.log(" Parsed JSON:", JSON.stringify(parsed, null, 2));

    const envelopeKey = Object.keys(parsed).find(k => k.includes('Envelope'));
    const bodyKey = Object.keys(parsed[envelopeKey]).find(k => k.includes('Body'));
    const body = parsed[envelopeKey][bodyKey];
    const responseKey = Object.keys(body).find(k => k.includes('ZFM_CUSTOM_INVOICE2Response'));
    const responseData = body[responseKey];

    const normalize = (v) => String(v || '').padStart(10, '0');

    const headerTable = responseData.ET_HEADER?.item || [];
    const headers = (Array.isArray(headerTable) ? headerTable : [headerTable]).map(item => ({
      vbeln: normalize(item.VBELN),
      kunnr: item.KUNNR || '',
      fkdat: item.FKDAT || '',
      netwr: item.NETWR || '',
      waerk: item.WAERK || ''
    }));

    const pdfTable = responseData.ET_PDF?.item || [];
    const pdfs = (Array.isArray(pdfTable) ? pdfTable : [pdfTable]).map(item => {
      let rawPdf = (item.PDF || '').replace(/&#xA;/g, '').replace(/\r?\n|\r/g, '').trim();
      return {
        vbeln: normalize(item.VBELN),
        pdfBase64: rawPdf || null
      };
    });
    lastPdfCache = pdfs;

    const invoices = headers.map(h => ({
      ...h,
      pdfAvailable: !!pdfs.find(p => p.vbeln === h.vbeln && p.pdfBase64)
    }));
    console.log("Invoices from SAP:", invoices);
    console.log("Cached PDFs VBELN:", pdfs.map(p => p.vbeln));

    return res.json({ success: true, invoices });

  } catch (err) {
    console.error(" Error fetching invoice data");

    if (err.response) {
      console.error(" Status:", err.response.status);
      console.error(" Headers:", err.response.headers);
      console.error(" Data:", err.response.data);
    } else if (err.request) {
      console.error(" No response received from SAP:", err.request);
    } else {
      console.error(" Request setup error:", err.message);
    }

    res.status(500).json({ error: 'Failed to fetch invoice data from SAP' });
  }
});

router.get('/invoice/pdf/:vbeln', (req, res) => {
  const { vbeln } = req.params;

  const normalize = (v) => String(v || '').padStart(10, '0');

  console.log(" Download requested VBELN:", vbeln, "Normalized:", normalize(vbeln));
  console.log(" Cached PDFs available:", lastPdfCache.map(p => ({
    vbeln: p.vbeln,
    hasData: !!p.pdfBase64,
    length: p.pdfBase64 ? p.pdfBase64.length : 0
  })));

  const pdfItem = lastPdfCache.find(p => p.vbeln === normalize(vbeln));

  if (!pdfItem || !pdfItem.pdfBase64) {
    return res.status(404).json({ error: 'PDF not found. Call /invoice first.' });
  }

  const pdfBuffer = Buffer.from(pdfItem.pdfBase64, 'base64');
  res.set({
    'Content-Type': 'application/pdf',
    'Content-Disposition': `attachment; filename=Invoice_${vbeln}.pdf`
  });

  return res.send(pdfBuffer);
});

module.exports = router;
