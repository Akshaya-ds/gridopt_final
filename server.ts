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
  const PORT = 3000;

  app.use(express.json());

  // REST API Routes

  // Health check
  app.get('/api/health', (req, res) => {
    res.json({ status: 'ok', service: 'GRIDOPT-AI Backend' });
  });

  // 1. Demand Forecast API
  app.get('/api/forecast', (req, res) => {
    try {
      const modifier = req.query.modifier ? parseFloat(req.query.modifier as string) : 1.0;
      const data = generateDemandForecast(isNaN(modifier) ? 1.0 : modifier);
      res.json(data);
    } catch (err: any) {
      res.status(500).json({ error: 'Failed to generate demand forecast', message: err.message });
    }
  });

  // 2. Renewables API
  app.get('/api/renewables', (req, res) => {
    try {
      const solarMod = req.query.solar ? parseFloat(req.query.solar as string) : 1.0;
      const windMod = req.query.wind ? parseFloat(req.query.wind as string) : 1.0;
      const hydroMod = req.query.hydro ? parseFloat(req.query.hydro as string) : 1.0;
      const data = generateRenewablesData(
        isNaN(solarMod) ? 1.0 : solarMod,
        isNaN(windMod) ? 1.0 : windMod,
        isNaN(hydroMod) ? 1.0 : hydroMod
      );
      res.json(data);
    } catch (err: any) {
      res.status(500).json({ error: 'Failed to generate renewable analysis', message: err.message });
    }
  });

  // 3. Generator Dataset API
  app.get('/api/generators', (req, res) => {
    res.json({ generators: DEFAULT_GENERATORS });
  });

  // 4. Battery Dataset API
  app.get('/api/battery', (req, res) => {
    res.json({ battery: DEFAULT_BATTERY });
  });

  // 5. Optimizer API
  app.post('/api/optimize', (req, res) => {
    try {
      const { forecast, renewables, generators, battery, carbonTaxPerTon } = req.body;

      const fData = forecast || generateDemandForecast(1.0).forecast;
      const rData = renewables || generateRenewablesData(1.0, 1.0, 1.0).renewables;
      const gData = generators || DEFAULT_GENERATORS;
      const bData = battery || DEFAULT_BATTERY;

      const optResult = runOptimization({
        forecast: fData,
        renewables: rData,
        generators: gData,
        battery: bData,
        carbonTaxPerTon: carbonTaxPerTon || 0,
      });

      const gridIntelligence = computeGridIntelligence(
        optResult.dispatch,
        optResult.summary,
        optResult.generators
      );

      const explanations = generateGridExplanations(
        optResult.dispatch,
        optResult.summary,
        optResult.generators
      );

      res.json({
        ...optResult,
        gridIntelligence,
        explanations,
      });
    } catch (err: any) {
      res.status(500).json({
        error: 'Optimization could not be completed. Please check the scenario inputs and try again.',
        details: err.message,
      });
    }
  });

  // 6. Grid Intelligence API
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
        optResult.dispatch,
        optResult.summary,
        optResult.generators
      );

      const explanations = generateGridExplanations(
        optResult.dispatch,
        optResult.summary,
        optResult.generators
      );

      res.json({
        gridIntelligence,
        summary: optResult.summary,
        explanations,
      });
    } catch (err: any) {
      res.status(500).json({ error: 'Failed to compute grid intelligence', message: err.message });
    }
  });

  // 7. What-If Simulator API
  app.post('/api/simulate', (req, res) => {
    try {
      const params: SimulationParams = req.body || {};
      const simulation = runSimulation(params);
      res.json(simulation);
    } catch (err: any) {
      res.status(500).json({
        error: 'Simulation could not be completed. Please adjust the input scenario and try again.',
        details: err.message,
      });
    }
  });

  // 8. Quantum Optimization API – runs genuine QAOA via Python + Qiskit Statevector
  app.post('/api/quantum-optimize', (req, res) => {
    const payload = req.body;

    // Spawn Python quantum optimizer as subprocess
    const pyPath = path.join(process.cwd(), 'server', 'quantum_optimizer.py');
    const python = spawn('python', [pyPath]);

    let stdout = '';
    let stderr = '';

    python.stdout.on('data', (chunk: Buffer) => { stdout += chunk.toString(); });
    python.stderr.on('data', (chunk: Buffer) => { stderr += chunk.toString(); });

    python.on('close', (code: number) => {
      if (code !== 0) {
        console.error('Quantum optimizer error:', stderr);
        res.status(500).json({
          error: 'Quantum optimizer process failed.',
          details: stderr.slice(-2000),
        });
        return;
      }
      try {
        const result = JSON.parse(stdout);
        if (result.error) {
          res.status(500).json({ error: result.error, details: result.traceback });
        } else {
          res.json(result);
        }
      } catch (e: any) {
        res.status(500).json({ error: 'Failed to parse quantum optimizer output', details: stdout.slice(-1000) });
      }
    });

    python.stdin.write(JSON.stringify(payload));
    python.stdin.end();
  });

  const vite = await createViteServer({
    server: {
      middlewareMode: true,
    },
    appType: 'spa',
  });

  app.use(vite.middlewares);

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`⚡ GRIDOPT-AI Server running on port ${PORT}`);
  });
}

startServer();
