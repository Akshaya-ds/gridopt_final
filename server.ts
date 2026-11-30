import express from 'express';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { DEFAULT_GENERATORS, DEFAULT_BATTERY } from './server/data';
import { generateDemandForecast } from './server/forecasting';
import { generateRenewablesData } from './server/renewables';
import { runOptimization } from './server/optimizer';
import { computeGridIntelligence } from './server/gridIntelligence';
import { generateGridExplanations } from './server/explainer';
import { runSimulation } from './server/simulator';
import { SimulationParams } from './src/types';
import { spawn } from 'child_process';

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;
  const isProduction = process.env.NODE_ENV === 'production';

  app.use(express.json());

  app.get('/api/health', (req, res) => {
    res.json({ status: 'ok', service: 'GRIDOPT-AI Backend' });
  });

  app.get('/api/forecast', (req, res) => {
    try {
      const modifier = req.query.modifier ? parseFloat(req.query.modifier as string) : 1.0;
      res.json(generateDemandForecast(isNaN(modifier) ? 1.0 : modifier));
    } catch (err: any) {
      res.status(500).json({ error: 'Failed to generate demand forecast', message: err.message });
    }
  });

  app.get('/api/renewables', (req, res) => {
    try {
      const solarMod = req.query.solar ? parseFloat(req.query.solar as string) : 1.0;
      const windMod = req.query.wind ? parseFloat(req.query.wind as string) : 1.0;
      const hydroMod = req.query.hydro ? parseFloat(req.query.hydro as string) : 1.0;
      res.json(generateRenewablesData(
        isNaN(solarMod) ? 1.0 : solarMod,
        isNaN(windMod) ? 1.0 : windMod,
        isNaN(hydroMod) ? 1.0 : hydroMod
      ));
    } catch (err: any) {
      res.status(500).json({ error: 'Failed to generate renewable analysis', message: err.message });
    }
  });

  app.get('/api/generators', (req, res) => {
    res.json({ generators: DEFAULT_GENERATORS });
  });

  app.get('/api/battery', (req, res) => {
    res.json({ battery: DEFAULT_BATTERY });
  });

  app.post('/api/optimize', (req, res) => {
    try {
      const { forecast, renewables, generators, battery, carbonTaxPerTon } = req.body;
      const fData = forecast || generateDemandForecast(1.0).forecast;
      const rData = renewables || generateRenewablesData(1.0, 1.0, 1.0).renewables;

      const optResult = runOptimization({
        forecast: fData,
        renewables: rData,
        generators: generators || DEFAULT_GENERATORS,
        battery: battery || DEFAULT_BATTERY,
        carbonTaxPerTon: carbonTaxPerTon || 0,
      });

      const gridIntelligence = computeGridIntelligence(
        optResult.dispatch, optResult.summary, optResult.generators
      );
      const explanations = generateGridExplanations(
        optResult.dispatch, optResult.summary, optResult.generators
      );

      res.json({ ...optResult, gridIntelligence, explanations });
    } catch (err: any) {
      res.status(500).json({
        error: 'Optimization could not be completed.',
        details: err.message,
      });
    }
  });

  app.get('/api/grid-intelligence', (req, res) => {
    try {
      const f = generateDemandForecast(1.0).forecast;
      const r = generateRenewablesData(1.0, 1.0, 1.0).renewables;
      const optResult = runOptimization({
        forecast: f,
        renewables: r,
        generators: DEFAULT_GENERATORS,
        battery: DEFAULT_BATTERY,
      });

      const gridIntelligence = computeGridIntelligence(
        optResult.dispatch, optResult.summary, optResult.generators
      );
      const explanations = generateGridExplanations(
        optResult.dispatch, optResult.summary, optResult.generators
      );

      res.json({ gridIntelligence, summary: optResult.summary, explanations });
    } catch (err: any) {
      res.status(500).json({ error: 'Failed to compute grid intelligence', message: err.message });
    }
  });

  app.post('/api/simulate', (req, res) => {
    try {
      const params: SimulationParams = req.body || {};
      res.json(runSimulation(params));
    } catch (err: any) {
      res.status(500).json({
        error: 'Simulation could not be completed.',
        details: err.message,
      });
    }
  });

  app.post('/api/quantum-optimize', (req, res) => {
    const payload = req.body;
    const pyPath = path.join(process.cwd(), 'server', 'quantum_optimizer.py');
    const python = spawn('python', [pyPath]);

    let stdout = '';
    let stderr = '';

    python.stdout.on('data', (chunk: Buffer) => { stdout += chunk.toString(); });
    python.stderr.on('data', (chunk: Buffer) => { stderr += chunk.toString(); });

    python.on('error', (err) => {
      console.error('Python spawn error:', err);
      if (!res.headersSent) {
        res.status(500).json({
          error: 'Could not start Python quantum optimizer.',
          details: err.message,
        });
      }
    });

    python.on('close', (code: number | null) => {
      if (code !== 0) {
        console.error('Quantum optimizer error:', stderr);
        if (!res.headersSent) {
          res.status(500).json({
            error: 'Quantum optimizer process failed.',
            details: stderr.slice(-2000),
          });
        }
        return;
      }

      try {
        const result = JSON.parse(stdout);
        if (result.error) {
          res.status(500).json({ error: result.error, details: result.traceback });
        } else {
          res.json(result);
        }
      } catch {
        res.status(500).json({
          error: 'Failed to parse quantum optimizer output.',
          details: stdout.slice(-1000),
        });
      }
    });

    python.stdin.write(JSON.stringify(payload));
    python.stdin.end();
  });

  if (isProduction) {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));

    app.get('*', (req, res) => {
      if (req.path.startsWith('/api/')) {
        return res.status(404).json({ error: 'API endpoint not found' });
      }
      res.sendFile(path.join(distPath, 'index.html'));
    });

    console.log('Production mode: Serving frontend from dist/');
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
    console.log('Development mode: Vite middleware enabled');
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`GRIDOPT-AI Server running on port ${PORT}`);
    console.log(`Environment: ${isProduction ? 'Production' : 'Development'}`);
  });
}

startServer().catch((error) => {
  console.error('Failed to start GRIDOPT-AI server:', error);
  process.exit(1);
});
