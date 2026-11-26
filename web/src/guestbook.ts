/**
 * Program IDL in camelCase format in order to be used in JS/TS.
 *
 * Note that this is only a type helper and is not the actual IDL. The original
 * IDL can be found at `target/idl/guestbook.json`.
 */
export type Guestbook = {
  "address": "7Z3wMfbRZUWBhvfhGcF25BQfAvNpmEpqqjbCTesVzRCr",
  "metadata": {
    "name": "guestbook",
    "version": "0.1.0",
    "spec": "0.1.0",
    "description": "Created with Anchor"
  },
  "instructions": [
    {
      "name": "post",
      "discriminator": [
        223,
        96,
        234,
        236,
        158,
        106,
        145,
        94
      ],
      "accounts": [
        {
          "name": "message",
          "writable": true,
          "signer": true
        },
        {
          "name": "author",
          "writable": true,
          "signer": true
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": [
        {
          "name": "text",
          "type": "string"
        }
      ]
    }
  ],
  "accounts": [
    {
      "name": "message",
      "discriminator": [
        110,
        151,
        23,
        110,
        198,
        6,
        125,
        181
      ]
    }
  ],
  "errors": [
    {
      "code": 6000,
      "name": "badLength",
      "msg": "bad length"
    }
  ],
  "types": [
    {
      "name": "message",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "author",
            "type": "pubkey"
          },
          {
            "name": "text",
            "type": "string"
          },
          {
            "name": "time",
            "type": "i64"
          }
        ]
      }
    }
  ]
};
