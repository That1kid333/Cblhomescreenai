import { Resend } from 'resend';

// http(s) links, www. links, and scheme-less links with a path
// (share.google/abc). A bare "citybucketlist.com" is allowed.
const LINK_RE = /https?:\/\/|\bwww\.|\b[a-z0-9-]+\.[a-z]{2,}\/\S/i;

export const handler = async (event, context) => {
  if (event.httpMethod !== 'POST') {
    return {
      statusCode: 405,
      body: JSON.stringify({ error: 'Method Not Allowed' })
    };
  }

  try {
    const data = JSON.parse(event.body);

    // Honeypot (matches lead.js): real users never see this field — pretend
    // success so bots move on without sending any email.
    if (typeof data.website === 'string' && data.website.trim() !== '') {
      return {
        statusCode: 200,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ success: true })
      };
    }

    // Basic server-side validation so bots can't relay garbage through Resend
    const email = String(data.email || '').trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !String(data.fullName || data.message || '').trim()) {
      return {
        statusCode: 400,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ error: 'Please provide a valid email and message.' })
      };
    }

    // The public /feedback form was used by a spam bot (Dec 25 2026). Every one
    // of its messages carried a link, and real feedback has no need for one.
    const isFeedback = String(data.topic || '').trim().toLowerCase() === 'feedback';
    if (isFeedback && LINK_RE.test(`${data.fullName || ''} ${data.message || ''}`)) {
      return {
        statusCode: 400,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ error: 'Please remove any web links from your feedback and try again.' })
      };
    }

    const resend = new Resend(process.env.RESEND_API_KEY);

    // 1. Send notification to site owner
    await resend.emails.send({
      from: 'City Bucket List <info@citybucketlist.com>',
      to: ['info@citybucketlist.com'],
      subject: `New Contact Form Submission: ${data.topic}`,
      text: `Name: ${data.fullName}\nEmail: ${data.email}\nPhone: ${data.phone}\nMessage: ${data.message}`
    });

    // 2. Send confirmation to user. The address is whatever was typed in, so
    // this must never repeat anything the visitor wrote (name, topic, message):
    // that would let anyone send their own text to strangers from our domain.
    // Feedback gets no confirmation at all.
    if (!isFeedback) {
      await resend.emails.send({
        from: 'City Bucket List <info@citybucketlist.com>',
        to: [email],
        subject: 'We received your message!',
        text: 'Hi,\n\nThank you for contacting City Bucket List. We have received your message and will get back to you within 24 hours.\n\nIf you did not contact us, you can ignore this email.\n\nCity Bucket List\nhttps://citybucketlist.com'
      });
    }

    return {
      statusCode: 200,
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ success: true })
    };
  } catch (error) {
    console.error('Resend error:', error);
    return {
      statusCode: 500,
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ error: error.message || 'Error sending email' })
    };
  }
};
