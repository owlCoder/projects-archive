# Dependency selection

Verified against npm registry and NuGet flat-container metadata on 2026-10-13.
SDK 10.0.100, Node 24.19.0, npm 11.19.0 are installed locally.
All exact package versions are committed in Directory.Packages.props, packages.lock.json and package-lock.json.

TypeScript 7 is currently incompatible with typescript-eslint 8.71.2 (peer requires <6.1); use the newest compatible stable TypeScript 6.0.3. This follows the plan's compatible-stable rule.

```json
{
  "nuget": {
    "Microsoft.EntityFrameworkCore": "10.0.12",
    "Microsoft.EntityFrameworkCore.Design": "10.0.12",
    "Microsoft.AspNetCore.OpenApi": "10.0.12",
    "Microsoft.AspNetCore.Authentication.JwtBearer": "10.0.12",
    "Microsoft.AspNetCore.Mvc.Testing": "10.0.12",
    "Npgsql.EntityFrameworkCore.PostgreSQL": "10.0.3",
    "Microsoft.NET.Test.Sdk": "18.10.1",
    "NUnit": "5.0.0",
    "NUnit3TestAdapter": "6.3.1",
    "Testcontainers.PostgreSql": "4.16.0"
  },
  "npm": {
    "react": {
      "version": "19.3.0",
      "engines": {
        "node": ">=0.10.0"
      },
      "peers": null
    },
    "react-dom": {
      "version": "19.3.0",
      "engines": null,
      "peers": {
        "react": "^19.3.0"
      }
    },
    "vite": {
      "version": "8.3.4",
      "engines": {
        "node": "^20.19.0 || >=22.12.0"
      },
      "peers": {
        "tsx": "^4.8.1",
        "jiti": ">=1.21.0",
        "less": "^4.0.0",
        "sass": "^1.70.0",
        "yaml": "^2.4.2",
        "stylus": ">=0.54.8",
        "terser": "^5.16.0",
        "esbuild": "^0.27.0 || ^0.28.0",
        "sugarss": "^5.0.0",
        "@types/node": "^20.19.0 || >=22.12.0",
        "sass-embedded": "^1.70.0",
        "@vitejs/devtools": "^0.7.1"
      }
    },
    "typescript": {
      "version": "6.0.3",
      "engines": {
        "node": ">=16.20.0"
      },
      "peers": null
    },
    "@vitejs/plugin-react": {
      "version": "6.1.2",
      "engines": {
        "node": "^20.19.0 || >=22.12.0"
      },
      "peers": {
        "vite": "^8.0.0",
        "oxc-transform-react": "^0.152.0",
        "@rolldown/plugin-babel": "^0.1.7 || ^0.2.0",
        "babel-plugin-react-compiler": "^1.0.0"
      }
    },
    "react-router": {
      "version": "8.4.0",
      "engines": {
        "node": ">=22.22.0"
      },
      "peers": {
        "react": ">=19.2.7",
        "react-dom": ">=19.2.7"
      }
    },
    "@tanstack/react-query": {
      "version": "5.104.2",
      "engines": null,
      "peers": {
        "react": "^18 || ^19"
      }
    },
    "react-hook-form": {
      "version": "7.90.0",
      "engines": {
        "node": ">=18.0.0"
      },
      "peers": {
        "react": "^16.8.0 || ^17 || ^18 || ^19",
        "@types/react": "*"
      }
    },
    "zod": {
      "version": "4.6.7",
      "engines": null,
      "peers": null
    },
    "vitest": {
      "version": "5.0.4",
      "engines": {
        "node": "^22.12.0 || ^24.0.0 || >=26.0.0"
      },
      "peers": {
        "vite": "^6.4.0 || ^7.0.0 || ^8.0.0",
        "jsdom": "*",
        "happy-dom": "*",
        "@vitest/ui": "5.0.4",
        "@types/node": "^22.0.0 || >=24.0.0",
        "@edge-runtime/vm": "*",
        "@opentelemetry/api": "^1.9.0",
        "@vitest/coverage-v8": "5.0.4",
        "@vitest/browser-preview": "5.0.4",
        "@vitest/coverage-istanbul": "5.0.4",
        "@vitest/browser-playwright": "5.0.4",
        "@vitest/browser-webdriverio": "^5.0.0-beta.5 || >=5.0.0"
      }
    },
    "@testing-library/react": {
      "version": "16.3.3",
      "engines": {
        "node": ">=18"
      },
      "peers": {
        "react": "^18.0.0 || ^19.0.0",
        "react-dom": "^18.0.0 || ^19.0.0",
        "@types/react": "^18.0.0 || ^19.0.0",
        "@types/react-dom": "^18.0.0 || ^19.0.0",
        "@testing-library/dom": "^10.0.0"
      }
    },
    "@testing-library/jest-dom": {
      "version": "7.0.1",
      "engines": {
        "npm": ">=6",
        "node": ">=22",
        "yarn": ">=1"
      },
      "peers": {
        "vitest": ">= 0.32",
        "@testing-library/dom": ">=10 <11"
      }
    },
    "@testing-library/user-event": {
      "version": "14.6.7",
      "engines": {
        "npm": ">=6",
        "node": ">=12"
      },
      "peers": {
        "@testing-library/dom": ">=7.21.4"
      }
    },
    "jsdom": {
      "version": "30.1.2",
      "engines": {
        "node": "^22.22.2 || ^24.15.0 || >=26.0.0"
      },
      "peers": {
        "canvas": "^3.2.3"
      }
    },
    "@playwright/test": {
      "version": "1.64.0",
      "engines": {
        "node": ">=20"
      },
      "peers": null
    },
    "eslint": {
      "version": "10.12.0",
      "engines": {
        "node": "^20.19.0 || ^22.13.0 || >=24"
      },
      "peers": {
        "jiti": "*"
      }
    },
    "@eslint/js": {
      "version": "10.0.1",
      "engines": {
        "node": "^20.19.0 || ^22.13.0 || >=24"
      },
      "peers": {
        "eslint": "^10.0.0"
      }
    },
    "typescript-eslint": {
      "version": "8.71.2",
      "engines": {
        "node": "^18.18.0 || ^20.9.0 || >=21.1.0"
      },
      "peers": {
        "eslint": "^8.57.0 || ^9.0.0 || ^10.0.0",
        "typescript": ">=4.8.4 <6.1.0"
      }
    },
    "eslint-plugin-react-hooks": {
      "version": "7.1.1",
      "engines": {
        "node": ">=18"
      },
      "peers": {
        "eslint": "^3.0.0 || ^4.0.0 || ^5.0.0 || ^6.0.0 || ^7.0.0 || ^8.0.0-0 || ^9.0.0 || ^10.0.0"
      }
    },
    "eslint-plugin-react-refresh": {
      "version": "0.5.7",
      "engines": null,
      "peers": {
        "eslint": "^9 || ^10"
      }
    },
    "@types/react": {
      "version": "19.3.0",
      "engines": null,
      "peers": {}
    },
    "@types/react-dom": {
      "version": "19.3.0",
      "engines": null,
      "peers": {
        "@types/react": "^19.3.0"
      }
    },
    "@types/node": {
      "version": "24.19.2",
      "engines": null,
      "peers": {}
    }
  }
}
```

Sources: https://registry.npmjs.org/ and https://api.nuget.org/v3-flatcontainer/ . Security advisories are checked after restore/install.

EF Core Relational is explicitly pinned to 10.0.12 alongside EF Core/Design (resolves the Npgsql transitive 10.0.4 mismatch). Prettier 3.9.10 is pinned for frontend formatting. Actual advisories are recorded by check.py full in .local/checks/nuget-advisories.json and npm audit; no unbounded latest is used in CI.
